from odoo import fields, models


class PortfolioService(models.Model):
    """Service item displayed in the What I Do section."""

    _name = 'portfolio.service'
    _description = 'Portfolio Service'
    _order = 'sequence, id'

    profile_id = fields.Many2one(
        'portfolio.profile',
        string='Profile',
        required=True,
        ondelete='cascade',
    )
    sequence = fields.Integer(default=10)
    order_label = fields.Char(
        string='Order Label',
        help='Optional prefix such as 01/. Leave empty to number automatically.',
    )
    icon_class = fields.Char(
        string='Bootstrap Icon Class',
        default='bi bi-brush',
        help='Bootstrap Icons class, e.g. bi bi-brush, bi bi-code-slash, bi bi-laptop.',
    )
    name = fields.Char(string='Service Title', required=True)
    description = fields.Text(string='Description')
