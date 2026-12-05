from datetime import timedelta

import psycopg2

from odoo import api, fields, models


class PortfolioContactNonce(models.Model):
    """Single-use nonces persisted in PostgreSQL to prevent token replay across workers."""

    _name = 'portfolio.contact.nonce'
    _description = 'Portfolio Contact Submission Nonce'
    _log_access = False

    nonce = fields.Char(string='Nonce', required=True, index=True)
    expires_at = fields.Datetime(string='Expires At', required=True, index=True)

    _unique_nonce = models.Constraint(
        'unique (nonce)',
        'Contact form token has already been used.',
    )

    @api.model
    def consume_nonce(self, nonce, ttl_seconds=7200):
        """Atomically record a nonce once; returns False on replay."""
        if not nonce:
            return False
        now = fields.Datetime.now()
        self.sudo().search([('expires_at', '<', now)], limit=200).unlink()
        expires_at = now + timedelta(seconds=ttl_seconds)
        try:
            with self.env.cr.savepoint():
                self.sudo().create({
                    'nonce': nonce,
                    'expires_at': expires_at,
                })
        except psycopg2.IntegrityError:
            return False
        return True


class PortfolioContactAttempt(models.Model):
    """Persistent rate-limit log for contact submissions across all Odoo workers."""

    _name = 'portfolio.contact.attempt'
    _description = 'Portfolio Contact Rate Limit Log'
    _order = 'create_date desc'

    ip_addr = fields.Char(string='IP Address', required=True, index=True)
    email = fields.Char(string='Normalized Email', index=True)
    status = fields.Selection(
        [('ok', 'Accepted'), ('blocked', 'Blocked')],
        string='Status',
        required=True,
        index=True,
    )
    reason = fields.Char(string='Reason')

    @api.model
    def is_rate_limited(self, ip_addr, email=None):
        """Check per-IP burst limits, 24h IP cap, and per-email cap."""
        now = fields.Datetime.now()
        cutoff_7d = now - timedelta(days=7)
        stale = self.sudo().search([('create_date', '<', cutoff_7d)], limit=200)
        if stale:
            stale.unlink()

        cutoff_10m = now - timedelta(minutes=10)
        blocked_10m = self.sudo().search_count([
            ('ip_addr', '=', ip_addr),
            ('status', '=', 'blocked'),
            ('create_date', '>=', cutoff_10m),
        ])
        if blocked_10m >= 12:
            return True

        accepted_10m = self.sudo().search_count([
            ('ip_addr', '=', ip_addr),
            ('status', '=', 'ok'),
            ('create_date', '>=', cutoff_10m),
        ])
        if accepted_10m >= 3:
            return True

        cutoff_24h = now - timedelta(hours=24)
        accepted_24h = self.sudo().search_count([
            ('ip_addr', '=', ip_addr),
            ('status', '=', 'ok'),
            ('create_date', '>=', cutoff_24h),
        ])
        if accepted_24h >= 8:
            return True

        if email:
            email_24h = self.sudo().search_count([
                ('email', '=', email),
                ('status', '=', 'ok'),
                ('create_date', '>=', cutoff_24h),
            ])
            if email_24h >= 3:
                return True

        return False

    @api.model
    def record_attempt(self, ip_addr, status, reason='', email=False):
        """Log a submission attempt for multi-worker rate limiting."""
        self.sudo().create({
            'ip_addr': ip_addr or '0.0.0.0',
            'email': email or False,
            'status': status,
            'reason': (reason or '')[:64] or False,
        })
