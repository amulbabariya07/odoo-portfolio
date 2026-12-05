from odoo import fields, models


class PortfolioAward(models.Model):
    """Award / achievement card displayed in the Awards section."""

    _name = 'portfolio.award'
    _description = 'Portfolio Award'
    _order = 'sequence, id'

    profile_id = fields.Many2one(
        'portfolio.profile',
        string='Profile',
        required=True,
        ondelete='cascade',
    )
    sequence = fields.Integer(default=10)
    name = fields.Char(string='Award Title', required=True)
    year = fields.Char(string='Year', default='2023')
    description = fields.Text(string='Description')
