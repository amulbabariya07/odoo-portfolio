from odoo import fields, models


class PortfolioBlogPost(models.Model):
    """Journal / blog post item displayed in Blog Posts and its single post page."""

    _name = 'portfolio.blog.post'
    _description = 'Portfolio Blog Post'
    _order = 'sequence, id'

    profile_id = fields.Many2one(
        'portfolio.profile',
        string='Profile',
        required=True,
        ondelete='cascade',
    )
    sequence = fields.Integer(default=10)
    name = fields.Char(string='Post Title', required=True)
    category = fields.Char(string='Category', default='Category')
    author_name = fields.Char(string='Posted By', default='Admin')
    published_label = fields.Char(string='Date Label', default='Oct 8')
    tags = fields.Char(
        string='Tags',
        help='Comma-separated tags, e.g. Tag 1, Tag 2, Tag 3',
    )
    short_description = fields.Text(string='Summary')
    content = fields.Html(string='Article Content')
    image = fields.Image(string='Card Image', max_width=1280, max_height=800)
    wide_image = fields.Image(string='Wide Article Image', max_width=1920, max_height=1080)
    gallery_image = fields.Image(string='Lightbox Image', max_width=1280, max_height=800)
    video_image = fields.Image(string='Video Poster Image', max_width=1280, max_height=800)
    video_url = fields.Char(string='Video URL (YouTube/Vimeo)')

    def get_tag_list(self):
        """Return non-empty trimmed tag labels."""
        self.ensure_one()
        if not self.tags:
            return ['Tag 1', 'Tag 2', 'Tag 3']
        items = [part.strip() for part in self.tags.split(',') if part.strip()]
        return items or ['Tag 1']
