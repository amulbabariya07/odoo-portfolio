from odoo import models, fields, api
from odoo.exceptions import ValidationError

class PortfolioProfile(models.Model):
    _name = 'portfolio.profile'
    _description = 'Portfolio Profile'
    _inherit = ['mail.thread', 'mail.activity.mixin', 'image.mixin']
    _order = 'sequence, id'

    name = fields.Char(string='Name', required=True, tracking=True)
    date_of_birth = fields.Date(string='Date of Birth')
    email = fields.Char(string='Email')
    phone = fields.Char(string='Phone')
    country_id = fields.Many2one('res.country', string='Country')
    state_id = fields.Many2one('res.country.state', string='State', domain="[('country_id', '=?', country_id)]")
    city = fields.Char(string='City')
    
    linkedin_url = fields.Char(string='LinkedIn URL')
    github_url = fields.Char(string='GitHub URL')
    facebook_url = fields.Char(string='Facebook URL')
    twitter_url = fields.Char(string='Twitter / X URL')
    instagram_url = fields.Char(string='Instagram URL')
    brand_name = fields.Char(string='Header Brand Name')
    projects_done = fields.Char(string='Projects Done')
    years_experience_display = fields.Char(string='Years of Experience Display')
    worldwide_clients = fields.Char(string='Worldwide Clients')
    portfolio_description = fields.Text(string='Portfolio Section Description')
    blog_description = fields.Text(string='Blog Section Description')
    map_latitude = fields.Char(string='Map Latitude', default='51.513569')
    map_longitude = fields.Char(string='Map Longitude', default='-0.123443')
    google_maps_api_key = fields.Char(string='Google Maps API Key')
    footer_text = fields.Char(string='Footer Copyright Text')
    
    resume = fields.Binary(string='Resume')
    resume_name = fields.Char(string='Resume File Name')
    
    about_me = fields.Html(string='About Me')
    short_intro = fields.Text(string='Short Introduction')
    
    active = fields.Boolean(default=True)
    sequence = fields.Integer(default=10)
    
    total_experience = fields.Char(string='Total Experience', compute='_compute_total_experience')
    
    education_ids = fields.One2many('portfolio.education', 'profile_id', string='Education')
    experience_ids = fields.One2many('portfolio.experience', 'profile_id', string='Experience')
    skill_ids = fields.One2many('portfolio.skill', 'profile_id', string='Skills')
    language_ids = fields.One2many('portfolio.language', 'profile_id', string='Languages')
    service_ids = fields.One2many('portfolio.service', 'profile_id', string='Services')
    client_logo_ids = fields.One2many('portfolio.client.logo', 'profile_id', string='Client Logos')
    project_ids = fields.One2many('portfolio.project', 'profile_id', string='Projects')
    award_ids = fields.One2many('portfolio.award', 'profile_id', string='Awards')
    testimonial_ids = fields.One2many('portfolio.testimonial', 'profile_id', string='Testimonials')
    blog_post_ids = fields.One2many('portfolio.blog.post', 'profile_id', string='Blog Posts')

    @api.depends('experience_ids.experience_duration', 'experience_ids.employment_type')
    def _compute_total_experience(self):
        for record in self:
            total_months = 0
            for exp in record.experience_ids:
                if exp.start_date and exp.employment_type != 'internship':
                    end = exp.end_date or fields.Date.today()
                    if end > exp.start_date:
                        delta = end - exp.start_date
                        # Approximate months
                        total_months += int(delta.days / 30.416)
            
            years = total_months // 12
            months = total_months % 12
            
            if years > 0 and months > 0:
                record.total_experience = f"{years} Years {months} Months"
            elif years > 0:
                record.total_experience = f"{years} Years"
            elif months > 0:
                record.total_experience = f"{months} Months"
            else:
                record.total_experience = "0 Months"

    @api.model_create_multi
    def create(self, vals_list):
        if self.search_count([]) > 0:
            raise ValidationError("You can only create one Portfolio Profile.")
        return super().create(vals_list)

    def unlink(self):
        raise ValidationError("You cannot delete the Portfolio Profile.")

    def _normalize_external_url(self, url):
        """Ensure external social URLs include an HTTP(S) scheme."""
        if not url:
            return '#'
        cleaned = url.strip()
        if cleaned.startswith(('http://', 'https://', '/', '#')):
            return cleaned
        return f'https://{cleaned}'

    def _get_experience_years_badge(self):
        """Return compact experience counter string matching the Mone stat block."""
        self.ensure_one()
        if self.years_experience_display:
            return self.years_experience_display
        if self.experience_ids:
            total_months = 0
            for exp in self.experience_ids:
                if exp.start_date and exp.employment_type != 'internship':
                    end = exp.end_date or fields.Date.today()
                    if end > exp.start_date:
                        total_months += int((end - exp.start_date).days / 30.416)
            years = total_months // 12
            if years > 0:
                return f'{years}+'
            if total_months > 0:
                return f'{total_months}m'
        return '13+'

    def _get_social_links(self):
        """Return social circle links for the Connect section."""
        self.ensure_one()
        links = []
        candidates = [
            (self.facebook_url, 'bi bi-facebook', 'Facebook'),
            (self.twitter_url, 'bi bi-twitter', 'Twitter'),
            (self.instagram_url, 'bi bi-instagram', 'Instagram'),
            (self.linkedin_url, 'bi bi-linkedin', 'LinkedIn'),
            (self.github_url, 'bi bi-github', 'GitHub'),
        ]
        for url, icon_class, label in candidates:
            if url:
                links.append({
                    'url': self._normalize_external_url(url),
                    'icon_class': icon_class,
                    'label': label,
                    'external': True,
                })
        if self.resume:
            links.append({
                'url': f'/web/content/portfolio.profile/{self.id}/resume?download=true',
                'icon_class': 'bi bi-download',
                'label': 'Download Resume',
                'external': True,
            })
        if not links:
            links = [
                {'url': '#mone-contact', 'icon_class': 'bi bi-facebook', 'label': 'Facebook', 'external': False},
                {'url': '#mone-contact', 'icon_class': 'bi bi-twitter', 'label': 'Twitter', 'external': False},
                {'url': '#mone-contact', 'icon_class': 'bi bi-instagram', 'label': 'Instagram', 'external': False},
            ]
        return links
