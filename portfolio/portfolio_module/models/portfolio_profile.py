from odoo import api, models


class PortfolioProfile(models.Model):
    _inherit = 'portfolio.profile'

    @api.model
    def _amul_fill_defaults(self):
        """Fill the website numbers used by the new design, only where they are still empty."""
        defaults = {
            'brand_name': 'Amul',
            'years_experience_display': '2+',
            'worldwide_clients': '900',
            'footer_text': 'Freelance Odoo Developer',
        }
        for profile in self.sudo().search([]):
            vals = {k: v for k, v in defaults.items() if not profile[k]}
            if not profile.projects_done:
                vals['projects_done'] = '%s+' % self.env['portfolio.module'].sudo().search_count([])
            if vals:
                profile.write(vals)
        return True
