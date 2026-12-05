import logging
import re
import secrets
import threading

from odoo import SUPERUSER_ID, api, fields, models
from odoo.exceptions import ValidationError
from odoo.modules.registry import Registry
from odoo.tools.mail import email_normalize, single_email_re

_logger = logging.getLogger(__name__)
_HEADER_CTRL_RE = re.compile(r'[\r\n\x00-\x1f\x7f]+')


def _clean_single_line(value):
    return _HEADER_CTRL_RE.sub(' ', value).strip() if value else False


class PortfolioContact(models.Model):
    _name = 'portfolio.contact'
    _description = 'Portfolio Contact Inquiry'
    _order = 'create_date desc'

    name = fields.Char(string='Name', required=True)
    email = fields.Char(string='Email')
    phone = fields.Char(string='Phone')
    subject = fields.Char(string='Subject')
    description = fields.Text(string='Message/Description', required=True)
    attachment_ids = fields.Many2many('ir.attachment', string='Attachments')
    source_ip = fields.Char(string='IP Address', readonly=True)
    source_page = fields.Char(string='Source Page', readonly=True)
    user_agent = fields.Char(string='User Agent', readonly=True)

    state = fields.Selection([
        ('new', 'New'),
        ('in_progress', 'In Progress'),
        ('done', 'Done')
    ], string='Status', default='new', required=True, group_expand='_expand_states')

    color = fields.Integer(string='Color Index')
    access_token = fields.Char(
        string='Access Token',
        default=lambda self: secrets.token_urlsafe(32),
        copy=False,
    )

    @api.model_create_multi
    def create(self, vals_list):
        sanitized = []
        for vals in vals_list:
            clean = dict(vals)
            for key in ('name', 'email', 'phone', 'subject', 'source_ip', 'source_page', 'user_agent'):
                if clean.get(key):
                    clean[key] = _clean_single_line(clean[key])
            if clean.get('email'):
                clean['email'] = email_normalize(clean['email']) or clean['email']
            sanitized.append(clean)

        records = super().create(sanitized)

        mail_server_portfolio = self.env['ir.mail_server'].sudo().search(
            [('smtp_user', '=', 'portfolio.amul@gmail.com')], limit=1
        )
        mail_server_amul = self.env['ir.mail_server'].sudo().search(
            [('smtp_user', '=', 'amulbabariya07@gmail.com')], limit=1
        )

        db_name = self.env.cr.dbname
        mail_ids_to_send = []

        for record in records:
            # Send Notification to Admin
            if mail_server_portfolio:
                admin_template = self.env.ref(
                    'portfolio_base.email_template_portfolio_contact_admin',
                    raise_if_not_found=False,
                )
                if admin_template:
                    email_values = {
                        'mail_server_id': mail_server_portfolio.id,
                        'email_to': 'amulbabariya07@gmail.com',
                    }

                    # Include multiple attachments if the user uploaded them
                    if record.attachment_ids:
                        email_values['attachment_ids'] = record.attachment_ids.ids

                    mail_id = admin_template.sudo().send_mail(
                        record.id,
                        force_send=False,
                        email_values=email_values,
                    )
                    mail_ids_to_send.append(mail_id)

            # Send Auto-reply to Client only when email is a verified single address
            normalized_client = email_normalize(record.email) if record.email else False
            if mail_server_amul and normalized_client and single_email_re.match(normalized_client):
                client_template = self.env.ref(
                    'portfolio_base.email_template_portfolio_contact_client',
                    raise_if_not_found=False,
                )
                if client_template:
                    mail_id = client_template.sudo().send_mail(
                        record.id,
                        force_send=False,
                        email_values={'mail_server_id': mail_server_amul.id},
                    )
                    mail_ids_to_send.append(mail_id)

        if mail_ids_to_send:
            # Dispatch only after transaction commits so background cursor sees the new rows.
            queued_ids = list(mail_ids_to_send)

            @self.env.cr.postcommit.add
            def _dispatch_contact_emails():
                def send_async_emails(target_db, mail_ids):
                    try:
                        db_registry = Registry(target_db)
                        with db_registry.cursor() as cr:
                            thread_env = api.Environment(cr, SUPERUSER_ID, {})
                            thread_env['mail.mail'].browse(mail_ids).send()
                    except Exception:
                        _logger.exception('Failed sending portfolio contact emails')

                threading.Thread(
                    target=send_async_emails,
                    args=(db_name, queued_ids),
                    daemon=True,
                ).start()

        return records

    @api.model
    def _expand_states(self, values, domain):
        return ['new', 'in_progress', 'done']

    @api.constrains('email', 'phone')
    def _check_contact_info(self):
        for record in self:
            if not record.email and not record.phone:
                raise ValidationError("Please provide at least an Email address or a Phone number so we can reach you.")
            if record.email:
                norm = email_normalize(record.email)
                if not norm or not single_email_re.match(norm):
                    raise ValidationError("Please provide a valid email address.")

    def action_open_record(self):
        self.ensure_one()
        return {
            'type': 'ir.actions.act_window',
            'res_model': 'portfolio.contact',
            'res_id': self.id,
            'view_mode': 'form',
            'target': 'current',
        }

    def action_in_progress(self):
        for rec in self:
            rec.state = 'in_progress'

    def action_done(self):
        for rec in self:
            rec.state = 'done'

