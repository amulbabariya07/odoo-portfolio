from odoo import fields, models


class PortfolioTestimonial(models.Model):
    """Client testimonial slide displayed in the Testimonial slider."""

    _name = 'portfolio.testimonial'
    _description = 'Portfolio Testimonial'
    _order = 'sequence, id'

    profile_id = fields.Many2one(
        'portfolio.profile',
        string='Profile',
        required=True,
        ondelete='cascade',
    )
    sequence = fields.Integer(default=10)
    name = fields.Char(string='Author Name', required=True)
    role = fields.Char(string='Role / Company', default='CTO - Company')
    quote = fields.Text(string='Quote', required=True)
    avatar = fields.Image(string='Avatar', max_width=560, max_height=560)
