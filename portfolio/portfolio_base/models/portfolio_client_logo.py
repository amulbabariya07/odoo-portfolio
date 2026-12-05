from odoo import fields, models


class PortfolioClientLogo(models.Model):
    """Client logo displayed in the Clients slider."""

    _name = 'portfolio.client.logo'
    _description = 'Portfolio Client Logo'
    _order = 'sequence, id'

    profile_id = fields.Many2one(
        'portfolio.profile',
        string='Profile',
        required=True,
        ondelete='cascade',
    )
    sequence = fields.Integer(default=10)
    name = fields.Char(string='Client Name', required=True)
    logo = fields.Image(string='Logo Image', max_width=512, max_height=256)
    url = fields.Char(string='Client Website URL')
