from odoo import fields, models


class PortfolioProject(models.Model):
    """Portfolio work item displayed in Recent Works and its single detail page."""

    _name = 'portfolio.project'
    _description = 'Portfolio Project'
    _order = 'sequence, id'

    profile_id = fields.Many2one(
        'portfolio.profile',
        string='Profile',
        required=True,
        ondelete='cascade',
    )
    sequence = fields.Integer(default=10)
    name = fields.Char(string='Project Title', required=True)
    categories = fields.Char(
        string='Categories',
        help='Comma-separated categories, e.g. Category, Design, Branding',
    )
    short_description = fields.Text(string='Short Description')
    description = fields.Html(string='Detailed Description')
    image = fields.Image(string='Thumbnail Image', max_width=1280, max_height=800)
    wide_image = fields.Image(string='Wide Detail Image', max_width=1920, max_height=1080)
    gallery_image = fields.Image(string='Lightbox Image', max_width=1280, max_height=800)
    video_image = fields.Image(string='Video Poster Image', max_width=1280, max_height=800)
    video_url = fields.Char(string='Video URL (YouTube/Vimeo)')
    services_summary = fields.Char(string='Services')
    client_name = fields.Char(string='Client')
    project_url = fields.Char(string='Project Link')
    duration = fields.Char(string='Duration')

    def get_category_list(self):
        """Return non-empty trimmed category labels."""
        self.ensure_one()
        if not self.categories:
            return ['Category', 'Category', 'Category']
        items = [part.strip() for part in self.categories.split(',') if part.strip()]
        return items or ['Category']
