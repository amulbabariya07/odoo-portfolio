import base64
from datetime import datetime, timedelta
import hashlib
import logging
import os
import re
import secrets
import time
from urllib.parse import urlparse

from odoo import fields, http
from odoo.exceptions import UserError, ValidationError
from odoo.http import request
from odoo.tools import html2plaintext
from odoo.tools.mail import email_normalize, single_email_re
from odoo.tools.misc import consteq, hmac

_logger = logging.getLogger(__name__)

_CONTACT_MIN_DWELL_SECONDS = 3
_CONTACT_MAX_AGE_SECONDS = 7200
_CONTACT_POW_PREFIX = '000'
_CONTACT_POW_MAX_COUNTER = 500000
_CONTACT_MAX_FILES = 5
_CONTACT_MAX_FILE_BYTES = 5 * 1024 * 1024
_CONTACT_ALLOWED_EXTS = {'.png', '.jpg', '.jpeg', '.webp', '.gif', '.pdf', '.zip', '.txt', '.csv'}
_DISPOSABLE_EMAIL_DOMAINS = {
    '10minutemail.com', 'dispostable.com', 'fakeinbox.com', 'getnada.com',
    'guerrillamail.com', 'maildrop.cc', 'mailinator.com', 'sharklasers.com',
    'temp-mail.org', 'tempmail.com', 'throwawaymail.com', 'trashmail.com',
    'yopmail.com',
}
_URL_RE = re.compile(r'(?:https?://|www\.)\S+', re.IGNORECASE)
_INJECTION_RE = re.compile(r'<\s*(?:script|iframe|object|embed|svg|a\b|img\b)|\[\s*(?:url|link)\b', re.IGNORECASE)
_PHONE_RE = re.compile(r'^[+\d][\d\s().-]{5,31}$')
_REPEAT_CHAR_RE = re.compile(r'(.)\1{11,}')
_HEX32_RE = re.compile(r'^[0-9a-f]{32}$')

DEFAULT_BIOGRAPHY = (
    'Lorem ipsum dolor sit amet, consectetur adipisicing elit, sed do eiusmod '
    'tempor incididunt ut labore et dolore magna aliqua'
)
DEFAULT_SECTION_DESC = (
    'Lorem ipsum dolor sit amet, consectetur adipisicing elit, sed do eiusmod '
    'tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, '
    'quis nostrud exercitation'
)
DEFAULT_SKILLS = ['Web Development', 'UI & UX Design', 'Marketing', 'SEO', 'Management']
DEFAULT_SERVICES = [
    {
        'order': '01/',
        'icon_class': 'bi bi-brush',
        'name': 'Design',
        'description': (
            'Lorem ipsum dolor sit amet, consectetur adipisicing elit, sed do eiusmod '
            'tempor incididunt ut'
        ),
    },
    {
        'order': '02/',
        'icon_class': 'bi bi-code-slash',
        'name': 'Development',
        'description': (
            'Lorem ipsum dolor sit amet, consectetur adipisicing elit, sed do eiusmod '
            'tempor incididunt ut labore et'
        ),
    },
    {
        'order': '03/',
        'icon_class': 'bi bi-laptop',
        'name': 'Marketing',
        'description': (
            'Lorem ipsum dolor sit amet, consectetur adipisicing elit, sed do eiusmod '
            'tempor incididunt ut labore'
        ),
    },
]
DEFAULT_AWARDS = [
    {
        'name': 'Award Title',
        'year': '2023',
        'description': (
            'Lorem ipsum dolor sit amet, consectetur adipisicing elit, sed do eiusmod '
            'tempor incididunt ut labore et dolore'
        ),
    },
    {
        'name': 'Award Title',
        'year': '2023',
        'description': (
            'Lorem ipsum dolor sit amet, consectetur adipisicing elit, sed do eiusmod '
            'tempor incididunt ut labore et'
        ),
    },
    {
        'name': 'Award Title',
        'year': '2023',
        'description': (
            'Lorem ipsum dolor sit amet, consectetur adipisicing elit, sed do eiusmod '
            'tempor incididunt ut labore'
        ),
    },
    {
        'name': 'Award Title',
        'year': '2023',
        'description': (
            'Lorem ipsum dolor sit amet, consectetur adipisicing elit, sed do eiusmod '
            'tempor incididunt ut labore'
        ),
    },
]
DEFAULT_TESTIMONIALS = [
    {
        'name': 'Alexander Warren',
        'role': 'CTO - Company',
        'quote': (
            'Lorem ipsum dolor sit amet, consectetur adipisicing elit, sed do eiusmod '
            'tempor incididunt ut labore et dolore'
        ),
        'avatar_url': '/portfolio_base/static/src/img/mone/testimonial-avatar.jpg',
    }
    for _ in range(3)
]
DEFAULT_PROJECTS = [
    {
        'slot': idx,
        'title': 'Project Title Here',
        'split_title_start': 'Project',
        'split_title_end': 'Title',
        'categories': ['Category', 'Category', 'Category'],
        'image_url': '/portfolio_base/static/src/img/mone/portfolio-img.jpg',
        'wide_image_url': '/portfolio_base/static/src/img/mone/portfolio-img-wide.jpg',
        'gallery_image_url': '/portfolio_base/static/src/img/mone/portfolio-img.jpg',
        'video_image_url': '/portfolio_base/static/src/img/mone/portfolio-img.jpg',
        'video_url': 'https://www.youtube.com/watch?v=W-j4QGAgNu8',
        'url': f'/portfolio/project/preview/{idx}',
        'short_description': (
            'Lorem ipsum dolor sit amet, consectetur adipisicing elit, sed do eiusmod '
            'tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, '
            'quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo '
            'consequat. Duis aute irure dolor in reprehenderit in voluptate velit'
        ),
        'body_text': (
            'Lorem ipsum dolor sit amet, consectetur adipisicing elit, sed do eiusmod '
            'tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, '
            'quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.'
        ),
        'services': ['List item', 'List item'],
        'client': 'FlaTheme',
        'project_link': 'www.flatheme.net',
        'project_href': '#mone-contact',
        'duration': '121 Hours',
    }
    for idx in range(1, 4)
]
DEFAULT_BLOG_POSTS = [
    {
        'slot': idx,
        'title': 'Blog Post Title',
        'split_title_start': 'Blog Post',
        'split_title_end': 'Title',
        'category': 'Category',
        'author': 'by Admin',
        'author_plain': 'admin',
        'date_label': 'Oct 8',
        'detail_date': 'Oct 11',
        'tags': ['Tag 1', 'Tag 2', 'Tag 3'],
        'image_url': '/portfolio_base/static/src/img/mone/blog-img.jpg',
        'wide_image_url': '/portfolio_base/static/src/img/mone/blog-img-wide.jpg',
        'gallery_image_url': '/portfolio_base/static/src/img/mone/blog-img.jpg',
        'video_image_url': '/portfolio_base/static/src/img/mone/blog-img.jpg',
        'video_url': 'https://www.youtube.com/watch?v=W-j4QGAgNu8',
        'url': f'/portfolio/blog/preview/{idx}',
        'short_description': (
            'Lorem ipsum dolor sit amet, consectetur adipisicing elit, sed do eiusmod '
            'tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, '
            'quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo '
            'consequat. Duis aute irure dolor in reprehenderit in voluptate velit'
        ),
        'body_text': (
            'Lorem ipsum dolor sit amet, consectetur adipisicing elit, sed do eiusmod '
            'tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, '
            'quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.'
        ),
    }
    for idx in range(1, 4)
]


def _split_gradient_title(title):
    """Split a heading so the last word gets the gradient accent, matching Mone."""
    parts = (title or '').strip().rsplit(' ', 1)
    if len(parts) == 2:
        return parts[0], parts[1]
    return '', title or ''


class PortfolioController(http.Controller):
    """HTTP routes for the Mone-styled portfolio website and contact submission."""

    def _get_primary_profile(self):
        return request.env['portfolio.profile'].sudo().search([], limit=1)

    def _get_header_brand(self, profile):
        if profile and profile.brand_name:
            return profile.brand_name
        if profile and profile.name:
            return profile.name.split()[0]
        return 'Mone'

    def _prepare_home_context(self, profile):
        brand_name = self._get_header_brand(profile)
        hero_name = profile.name if profile and profile.name else 'Arthur Jackson'
        avatar_url = (
            f'/web/image/portfolio.profile/{profile.id}/image_1920'
            if profile and profile.image_1920
            else '/portfolio_base/static/src/img/mone/hero-avatar.jpg'
        )
        biography = DEFAULT_BIOGRAPHY
        if profile:
            if profile.short_intro:
                biography = profile.short_intro
            elif profile.about_me:
                plain = html2plaintext(profile.about_me).strip()
                if plain:
                    biography = plain

        skills = (
            [s.name for s in profile.skill_ids]
            if profile and profile.skill_ids
            else list(DEFAULT_SKILLS)
        )
        social_links = (
            profile._get_social_links()
            if profile
            else [
                {'url': '#mone-contact', 'icon_class': 'bi bi-facebook', 'label': 'Facebook', 'external': False},
                {'url': '#mone-contact', 'icon_class': 'bi bi-twitter', 'label': 'Twitter', 'external': False},
                {'url': '#mone-contact', 'icon_class': 'bi bi-instagram', 'label': 'Instagram', 'external': False},
            ]
        )

        module_count = 0
        latest_module_title = ''
        latest_module_url = ''
        modules_cta_url = '#mone-portfolio'
        modules_cta_label = 'Recent Works'
        if 'portfolio.module' in request.env:
            module_env = request.env['portfolio.module'].sudo()
            module_count = module_env.search_count([])
            modules_cta_url = '/my-modules'
            modules_cta_label = 'See my modules'
            latest_mod = module_env.search([('is_featured', '=', True)], order='sequence, id desc', limit=1)
            if not latest_mod:
                latest_mod = module_env.search([], order='id desc', limit=1)
            if latest_mod:
                latest_module_title = latest_mod.name
                latest_module_url = f'/my-module/{latest_mod.id}'

        resume_url = (
            f'/web/content/portfolio.profile/{profile.id}/resume?download=true'
            if profile and profile.resume
            else ''
        )

        if profile and profile.projects_done:
            projects_done = profile.projects_done
        elif profile and profile.project_ids:
            projects_done = str(len(profile.project_ids))
        elif module_count:
            projects_done = f'{module_count}+'
        else:
            projects_done = '432'

        years_experience = profile._get_experience_years_badge() if profile else '13+'
        worldwide_clients = (
            profile.worldwide_clients
            if profile and profile.worldwide_clients
            else '900'
        )

        if profile and profile.service_ids:
            services = [
                {
                    'order': srv.order_label or f'{idx:02d}/',
                    'icon_class': srv.icon_class or 'bi bi-brush',
                    'name': srv.name,
                    'description': srv.description or '',
                }
                for idx, srv in enumerate(profile.service_ids, start=1)
            ]
        else:
            services = list(DEFAULT_SERVICES)

        if profile and profile.client_logo_ids:
            client_logos = [
                {
                    'name': client.name,
                    'logo_url': (
                        f'/web/image/portfolio.client.logo/{client.id}/logo'
                        if client.logo
                        else '/portfolio_base/static/src/img/mone/client-logo.jpg'
                    ),
                    'url': profile._normalize_external_url(client.url) if client.url else '#',
                }
                for client in profile.client_logo_ids
            ]
        else:
            client_logos = [
                {
                    'name': f'Client {idx}',
                    'logo_url': '/portfolio_base/static/src/img/mone/client-logo.jpg',
                    'url': '#',
                }
                for idx in range(1, 7)
            ]

        if profile and profile.project_ids:
            projects = []
            for proj in profile.project_ids:
                cats = proj.get_category_list()
                projects.append({
                    'title': proj.name,
                    'categories': cats,
                    'version_label': proj.duration or 'Version 19.0.0',
                    'meta_label': ' · '.join(cats[:2]) if cats else 'Odoo 19.0 · Module',
                    'image_url': (
                        f'/web/image/portfolio.project/{proj.id}/image'
                        if proj.image
                        else '/portfolio_base/static/src/img/mone/portfolio-img.jpg'
                    ),
                    'url': f'/portfolio/project/{proj.id}',
                })
        else:
            projects = [
                {
                    'title': item['title'],
                    'categories': item['categories'],
                    'version_label': 'Version 19.0.0',
                    'meta_label': 'Odoo 19.0 · Module',
                    'image_url': item['image_url'],
                    'url': item['url'],
                }
                for item in DEFAULT_PROJECTS
            ]

        if profile and profile.award_ids:
            awards = [
                {
                    'name': award.name,
                    'year': award.year or '',
                    'description': award.description or '',
                }
                for award in profile.award_ids
            ]
        else:
            awards = list(DEFAULT_AWARDS)

        if profile and profile.testimonial_ids:
            testimonials = [
                {
                    'name': item.name,
                    'role': item.role or '',
                    'quote': item.quote,
                    'avatar_url': (
                        f'/web/image/portfolio.testimonial/{item.id}/avatar'
                        if item.avatar
                        else '/portfolio_base/static/src/img/mone/testimonial-avatar.jpg'
                    ),
                }
                for item in profile.testimonial_ids
            ]
        else:
            testimonials = list(DEFAULT_TESTIMONIALS)

        if profile and profile.blog_post_ids:
            blog_posts = [
                {
                    'title': post.name,
                    'category': post.category or 'Category',
                    'author': f'by {post.author_name or "Admin"}',
                    'date_label': post.published_label or '',
                    'image_url': (
                        f'/web/image/portfolio.blog.post/{post.id}/image'
                        if post.image
                        else '/portfolio_base/static/src/img/mone/blog-img.jpg'
                    ),
                    'url': f'/portfolio/blog/{post.id}',
                }
                for post in profile.blog_post_ids
            ]
        else:
            blog_posts = [
                {
                    'title': item['title'],
                    'category': item['category'],
                    'author': item['author'],
                    'date_label': item['date_label'],
                    'image_url': item['image_url'],
                    'url': item['url'],
                }
                for item in DEFAULT_BLOG_POSTS
            ]

        if not latest_module_title:
            if projects:
                latest_module_title = projects[0]['title']
                latest_module_url = projects[0]['url']
            else:
                latest_module_title = 'POS Category Popup'
                latest_module_url = '#mone-portfolio'

        turnstile_site_key = request.env['ir.config_parameter'].sudo().get_param('cf.turnstile_site_key')
        year_now = datetime.now().year
        default_footer = f'© {year_now} {profile.name if profile and profile.name else "FlaTheme"}, All Rights Reserved.'

        return {
            'profile': profile,
            'main_object': profile,
            'brand_name': brand_name,
            'hero_name': hero_name,
            'avatar_url': avatar_url,
            'biography': biography,
            'skills': skills,
            'social_links': social_links,
            'projects_done': projects_done,
            'years_experience': years_experience,
            'worldwide_clients': worldwide_clients,
            'resume_url': resume_url,
            'modules_cta_url': modules_cta_url,
            'modules_cta_label': modules_cta_label,
            'latest_module_title': latest_module_title,
            'latest_module_url': latest_module_url,
            'services': services,
            'client_logos': client_logos,
            'projects': projects,
            'portfolio_description': (
                profile.portfolio_description if profile and profile.portfolio_description else DEFAULT_SECTION_DESC
            ),
            'awards': awards,
            'testimonials': testimonials,
            'blog_posts': blog_posts,
            'blog_description': (
                profile.blog_description if profile and profile.blog_description else DEFAULT_SECTION_DESC
            ),
            'contact_email': profile.email if profile and profile.email else 'contact@flatheme.net',
            'contact_phone': profile.phone if profile and profile.phone else '+123 456 7890',
            'map_latitude': profile.map_latitude if profile and profile.map_latitude else '51.513569',
            'map_longitude': profile.map_longitude if profile and profile.map_longitude else '-0.123443',
            'google_maps_api_key': profile.google_maps_api_key if profile and profile.google_maps_api_key else '',
            'footer_text': profile.footer_text if profile and profile.footer_text else default_footer,
            'turnstile_site_key': turnstile_site_key,
            'contact_guard': self._generate_contact_guard(),
            'is_home_page': True,
        }

    @http.route('/', type='http', auth='public', website=True)
    def index(self, **kw):
        profile = self._get_primary_profile()
        values = self._prepare_home_context(profile)
        values['submitted'] = kw.get('submitted', False)
        return request.render('portfolio_base.portfolio_home_page', values)

    @http.route('/portfolio/project/<int:project_id>', type='http', auth='public', website=True, sitemap=False)
    def project_single(self, project_id, **kw):
        profile = self._get_primary_profile()
        project = request.env['portfolio.project'].sudo().browse(project_id)
        if not project.exists():
            return request.not_found()

        all_projects = (
            project.profile_id.project_ids
            if project.profile_id
            else request.env['portfolio.project'].sudo().search([])
        )
        ids = all_projects.ids
        idx = ids.index(project.id) if project.id in ids else 0
        prev_url = f'/portfolio/project/{ids[idx - 1]}' if idx > 0 else '#'
        next_url = f'/portfolio/project/{ids[idx + 1]}' if idx + 1 < len(ids) else '#'

        start_title, end_title = _split_gradient_title(project.name)
        item = {
            'title': project.name,
            'split_title_start': start_title,
            'split_title_end': end_title,
            'short_description': project.short_description or '',
            'body_html': project.description,
            'body_text': '',
            'services': [s.strip() for s in (project.services_summary or '').split(',') if s.strip()] or project.get_category_list(),
            'client': project.client_name or (profile.name if profile else 'FlaTheme'),
            'project_link': project.project_url or 'www.flatheme.net',
            'project_href': profile._normalize_external_url(project.project_url) if profile and project.project_url else '#',
            'duration': project.duration or '121 Hours',
            'wide_image_url': (
                f'/web/image/portfolio.project/{project.id}/wide_image'
                if project.wide_image
                else (
                    f'/web/image/portfolio.project/{project.id}/image'
                    if project.image
                    else '/portfolio_base/static/src/img/mone/portfolio-img-wide.jpg'
                )
            ),
            'gallery_image_url': (
                f'/web/image/portfolio.project/{project.id}/gallery_image'
                if project.gallery_image
                else (
                    f'/web/image/portfolio.project/{project.id}/image'
                    if project.image
                    else '/portfolio_base/static/src/img/mone/portfolio-img.jpg'
                )
            ),
            'video_image_url': (
                f'/web/image/portfolio.project/{project.id}/video_image'
                if project.video_image
                else '/portfolio_base/static/src/img/mone/portfolio-img.jpg'
            ),
            'video_url': project.video_url or '',
        }
        base = request.httprequest.url_root.rstrip('/')
        owner = profile.name if profile and profile.name else 'Amul Babariya'
        return request.render('portfolio_base.portfolio_project_single', {
            'profile': profile,
            'brand_name': self._get_header_brand(profile),
            'item': item,
            'prev_url': prev_url,
            'next_url': next_url,
            'footer_text': self._prepare_home_context(profile)['footer_text'],
            'active_nav': 'portfolio',
            'is_home_page': False,
            'page_title': f'{project.name} | {owner}',
            'page_description': project.short_description or f'{project.name} custom Odoo case study by {owner}.',
            'page_canonical': f'{base}/portfolio/project/{project.id}',
        })

    @http.route('/portfolio/project/preview/<int:slot>', type='http', auth='public', website=True, sitemap=False)
    def project_single_preview(self, slot, **kw):
        if slot < 1 or slot > len(DEFAULT_PROJECTS):
            return request.not_found()
        profile = self._get_primary_profile()
        item = dict(DEFAULT_PROJECTS[slot - 1])
        item['body_html'] = False
        prev_url = f'/portfolio/project/preview/{slot - 1}' if slot > 1 else '#'
        next_url = f'/portfolio/project/preview/{slot + 1}' if slot < len(DEFAULT_PROJECTS) else '#'
        return request.render('portfolio_base.portfolio_project_single', {
            'profile': profile,
            'brand_name': self._get_header_brand(profile),
            'item': item,
            'prev_url': prev_url,
            'next_url': next_url,
            'footer_text': self._prepare_home_context(profile)['footer_text'],
            'active_nav': 'portfolio',
            'is_home_page': False,
            'page_noindex': True,
        })

    @http.route('/portfolio/blog/<int:post_id>', type='http', auth='public', website=True, sitemap=False)
    def blog_single(self, post_id, **kw):
        profile = self._get_primary_profile()
        post = request.env['portfolio.blog.post'].sudo().browse(post_id)
        if not post.exists():
            return request.not_found()

        all_posts = (
            post.profile_id.blog_post_ids
            if post.profile_id
            else request.env['portfolio.blog.post'].sudo().search([])
        )
        ids = all_posts.ids
        idx = ids.index(post.id) if post.id in ids else 0
        prev_url = f'/portfolio/blog/{ids[idx - 1]}' if idx > 0 else '#'
        next_url = f'/portfolio/blog/{ids[idx + 1]}' if idx + 1 < len(ids) else '#'

        start_title, end_title = _split_gradient_title(post.name)
        item = {
            'title': post.name,
            'split_title_start': start_title,
            'split_title_end': end_title,
            'short_description': post.short_description or '',
            'body_html': post.content,
            'body_text': '',
            'category': post.category or 'Category',
            'author_plain': post.author_name or 'admin',
            'tags': post.get_tag_list(),
            'detail_date': post.published_label or 'Oct 11',
            'wide_image_url': (
                f'/web/image/portfolio.blog.post/{post.id}/wide_image'
                if post.wide_image
                else (
                    f'/web/image/portfolio.blog.post/{post.id}/image'
                    if post.image
                    else '/portfolio_base/static/src/img/mone/blog-img-wide.jpg'
                )
            ),
            'gallery_image_url': (
                f'/web/image/portfolio.blog.post/{post.id}/gallery_image'
                if post.gallery_image
                else (
                    f'/web/image/portfolio.blog.post/{post.id}/image'
                    if post.image
                    else '/portfolio_base/static/src/img/mone/blog-img.jpg'
                )
            ),
            'video_image_url': (
                f'/web/image/portfolio.blog.post/{post.id}/video_image'
                if post.video_image
                else '/portfolio_base/static/src/img/mone/blog-img.jpg'
            ),
            'video_url': post.video_url or '',
        }
        base = request.httprequest.url_root.rstrip('/')
        owner = profile.name if profile and profile.name else 'Amul Babariya'
        return request.render('portfolio_base.portfolio_blog_single', {
            'profile': profile,
            'brand_name': self._get_header_brand(profile),
            'item': item,
            'prev_url': prev_url,
            'next_url': next_url,
            'footer_text': self._prepare_home_context(profile)['footer_text'],
            'active_nav': 'blog',
            'is_home_page': False,
            'page_title': f'{post.name} | {owner}',
            'page_description': post.short_description or f'{post.name} article by {owner}.',
            'page_canonical': f'{base}/portfolio/blog/{post.id}',
        })

    @http.route('/portfolio/blog/preview/<int:slot>', type='http', auth='public', website=True, sitemap=False)
    def blog_single_preview(self, slot, **kw):
        if slot < 1 or slot > len(DEFAULT_BLOG_POSTS):
            return request.not_found()
        profile = self._get_primary_profile()
        item = dict(DEFAULT_BLOG_POSTS[slot - 1])
        item['body_html'] = False
        prev_url = f'/portfolio/blog/preview/{slot - 1}' if slot > 1 else '#'
        next_url = f'/portfolio/blog/preview/{slot + 1}' if slot < len(DEFAULT_BLOG_POSTS) else '#'
        return request.render('portfolio_base.portfolio_blog_single', {
            'profile': profile,
            'brand_name': self._get_header_brand(profile),
            'item': item,
            'prev_url': prev_url,
            'next_url': next_url,
            'footer_text': self._prepare_home_context(profile)['footer_text'],
            'active_nav': 'blog',
            'is_home_page': False,
            'page_noindex': True,
        })

    @staticmethod
    def _session_guard_key():
        # Match Odoo's static session prefix (STORED_SESSION_BYTES=42) across soft rotations.
        return (request.session.sid or '')[:42]

    @classmethod
    def _generate_contact_guard(cls):
        """Generate an HMAC-signed, session-bound, time-stamped single-use form token."""
        issued_at = str(int(time.time()))
        nonce = secrets.token_hex(16)
        session_key = cls._session_guard_key()
        sig = hmac(request.env(su=True), 'portfolio_contact_guard', f'{issued_at}:{nonce}:{session_key}')
        return f'{issued_at}:{nonce}:{sig}'

    @staticmethod
    def _get_client_ip():
        return request.httprequest.remote_addr or '0.0.0.0'

    @staticmethod
    def _is_same_origin_request():
        sec_fetch_site = (request.httprequest.headers.get('Sec-Fetch-Site') or '').lower()
        if sec_fetch_site and sec_fetch_site not in ('same-origin', 'same-site', 'none'):
            return False
        origin = request.httprequest.headers.get('Origin')
        if origin:
            parsed = urlparse(origin)
            if parsed.netloc and parsed.netloc != request.httprequest.host:
                return False
        return True

    @staticmethod
    def _safe_redirect_path(raw_url, default='/contact?submitted=1'):
        url = (raw_url or '').strip()
        if not url or not url.startswith('/') or url.startswith('//'):
            return default
        parsed = urlparse(url)
        if parsed.scheme or parsed.netloc:
            return default
        return url

    @classmethod
    def _verify_contact_guard(cls, guard_token, client_proof):
        parts = (guard_token or '').split(':')
        if len(parts) != 3:
            return None, 'guard_expired', 'Security token missing. Please try sending again.'
        ts_str, nonce, sig = parts
        if not ts_str.isdigit() or not _HEX32_RE.match(nonce) or not sig:
            return None, 'guard_expired', 'Security token invalid. Please try sending again.'

        session_key = cls._session_guard_key()
        expected_sig = hmac(request.env(su=True), 'portfolio_contact_guard', f'{ts_str}:{nonce}:{session_key}')
        if not consteq(sig, expected_sig):
            return None, 'guard_expired', 'Security session expired. Please refresh and try again.'

        age = int(time.time()) - int(ts_str)
        if age < 0 or age > _CONTACT_MAX_AGE_SECONDS:
            return None, 'guard_expired', 'Security token expired. Please try sending again.'
        if age < _CONTACT_MIN_DWELL_SECONDS:
            return None, 'too_fast', 'Please take a moment before submitting.'

        proof_parts = (client_proof or '').split(':')
        if len(proof_parts) != 2 or not proof_parts[0].isdigit() or not proof_parts[1].isdigit():
            return None, 'bad_proof', 'Browser security verification failed. Please enable JavaScript and retry.'
        counter = int(proof_parts[0])
        dwell_ms = int(proof_parts[1])
        if counter > _CONTACT_POW_MAX_COUNTER or dwell_ms < 2000:
            return None, 'bad_proof', 'Browser security verification failed. Please retry.'

        digest = hashlib.sha256(f'{nonce}:{counter}'.encode('ascii')).hexdigest()
        if not digest.startswith(_CONTACT_POW_PREFIX):
            return None, 'bad_proof', 'Browser security check did not match. Please retry.'

        return nonce, None, None

    @staticmethod
    def _validate_contact_fields(kw, ip_addr):
        name = re.sub(r'[\r\n\x00-\x1f\x7f]+', ' ', (kw.get('name') or '')).strip()
        raw_email = re.sub(r'[\r\n\x00-\x1f\x7f]+', '', (kw.get('email') or '')).strip()
        phone = re.sub(r'[\r\n\x00-\x1f\x7f]+', ' ', (kw.get('phone') or '')).strip()
        subject = re.sub(r'[\r\n\x00-\x1f\x7f]+', ' ', (kw.get('subject') or '')).strip()
        message = (kw.get('description') or kw.get('message') or '').replace('\x00', '').strip()

        if not name or not message or (not raw_email and not phone):
            return None, 'Please fill in all required fields.'

        if len(name) < 2 or len(name) > 120 or len(re.findall(r'[^\W\d_]', name, re.UNICODE)) < 2:
            return None, 'Please enter a valid name.'
        if _URL_RE.search(name) or _INJECTION_RE.search(name) or '<' in name or '>' in name:
            return None, 'Links or HTML are not allowed in the name field.'

        norm_email = False
        if raw_email:
            if len(raw_email) > 160 or ',' in raw_email or ';' in raw_email:
                return None, 'Please provide a single valid email address.'
            norm_email = email_normalize(raw_email)
            if not norm_email or not single_email_re.match(norm_email):
                return None, 'Please provide a valid email address.'
            domain = norm_email.rsplit('@', 1)[-1].lower()
            if domain in _DISPOSABLE_EMAIL_DOMAINS:
                return None, 'Disposable email addresses are not accepted. Please use your real email.'

        if phone and not _PHONE_RE.match(phone):
            return None, 'Please enter a valid phone number.'

        if len(subject) > 160:
            return None, 'Subject is too long.'
        if subject and (_URL_RE.search(subject) or _INJECTION_RE.search(subject) or '<' in subject or '>' in subject):
            return None, 'Links or HTML are not allowed in the subject.'

        if len(message) < 10:
            return None, 'Please write at least 10 characters so I know how I can help.'
        if len(message) > 5000:
            return None, 'Message is too long (maximum 5000 characters).'
        if _INJECTION_RE.search(message):
            return None, 'HTML tags or BBCode links are not allowed in the message.'
        if len(_URL_RE.findall(message)) > 2:
            return None, 'Too many links in message.'
        compact_msg = re.sub(r'\s+', '', message.lower())
        if _REPEAT_CHAR_RE.search(compact_msg) or len(set(compact_msg)) < 4:
            return None, 'Please enter a meaningful project description.'

        cutoff_24h = fields.Datetime.now() - timedelta(hours=24)
        dup_domain = [('create_date', '>=', cutoff_24h)]
        if norm_email:
            dup_domain.append(('email', '=', norm_email))
        else:
            dup_domain.append(('source_ip', '=', ip_addr))
        recent = request.env['portfolio.contact'].sudo().search(dup_domain, limit=20)
        norm_desc = re.sub(r'\s+', ' ', message.lower())
        if any(re.sub(r'\s+', ' ', (r.description or '').lower()) == norm_desc for r in recent):
            return None, 'You already submitted this message recently.'

        return {
            'name': name,
            'email': norm_email or False,
            'phone': phone or False,
            'subject': subject or False,
            'description': message,
        }, None

    @staticmethod
    def _extract_safe_attachments():
        files = request.httprequest.files.getlist('attachment')
        if len(files) > _CONTACT_MAX_FILES:
            return None, f'You can attach at most {_CONTACT_MAX_FILES} files.'

        attachment_commands = []
        for att in files:
            if not att or not hasattr(att, 'read') or not att.filename:
                continue
            filename = os.path.basename(att.filename).strip()
            ext = os.path.splitext(filename)[1].lower()
            if ext not in _CONTACT_ALLOWED_EXTS:
                return None, 'Unsupported file type attached.'
            raw_bytes = att.read(_CONTACT_MAX_FILE_BYTES + 1)
            if len(raw_bytes) > _CONTACT_MAX_FILE_BYTES:
                return None, 'Each attached file must be 5 MB or smaller.'
            attachment_commands.append((0, 0, {
                'name': filename[:120],
                'type': 'binary',
                'datas': base64.b64encode(raw_bytes),
            }))
        return attachment_commands, None

    @http.route('/contact/token', type='http', auth='public', methods=['GET'], website=True, csrf=False)
    def contact_token(self, **kw):
        """Issue a fresh session-bound anti-bot token and CSRF token (un-cached)."""
        resp = request.make_json_response({
            'guard': self._generate_contact_guard(),
            'csrf_token': request.csrf_token(),
        })
        resp.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
        return resp

    @http.route('/contact', type='http', auth='public', website=True, sitemap=False)
    def contact(self, **kw):
        profile = self._get_primary_profile()
        values = self._prepare_home_context(profile)
        base = request.httprequest.url_root.rstrip('/')
        owner = profile.name if profile and profile.name else 'Amul Babariya'
        values.update({
            'submitted': kw.get('submitted', False),
            'captcha_error': kw.get('error') == 'captcha',
            'is_home_page': False,
            'active_nav': 'contact',
            'page_title': f'Contact {owner} — Freelance Odoo Developer',
            'page_description': f'Contact {owner} for custom Odoo module development, implementation, POS customization, and workflow automation.',
            'page_canonical': f'{base}/contact',
        })
        return request.render('portfolio_base.portfolio_contact_page', values)

    def _create_contact_record(self, kw):
        """Verify security controls, validate payload, and create a portfolio.contact record."""
        ip_addr = self._get_client_ip()
        attempt_env = request.env['portfolio.contact.attempt']

        if not self._is_same_origin_request():
            attempt_env.record_attempt(ip_addr, 'blocked', reason='origin')
            return None, 'origin', 'Invalid request origin.'

        if kw.get('company_website') or kw.get('fax_number'):
            attempt_env.record_attempt(ip_addr, 'blocked', reason='honeypot')
            return None, 'honeypot', None

        if attempt_env.is_rate_limited(ip_addr):
            attempt_env.record_attempt(ip_addr, 'blocked', reason='rate_limit')
            return None, 'rate_limit', 'Too many requests. Please wait a few minutes before sending another message.'

        try:
            request.env['ir.http']._verify_request_recaptcha_token('portfolio_contact')
        except (UserError, ValidationError) as err:
            _logger.warning('Portfolio contact CAPTCHA verification failed: %s', err)
            attempt_env.record_attempt(ip_addr, 'blocked', reason='captcha')
            return None, 'captcha', 'Security verification failed. Please try again.'

        nonce, guard_err, guard_msg = self._verify_contact_guard(
            kw.get('contact_guard'), kw.get('client_proof'),
        )
        if guard_err:
            attempt_env.record_attempt(ip_addr, 'blocked', reason=guard_err)
            return None, guard_err, guard_msg

        cleaned, val_err = self._validate_contact_fields(kw, ip_addr)
        if val_err:
            attempt_env.record_attempt(ip_addr, 'blocked', reason='validation')
            return None, 'validation', val_err

        norm_email = cleaned.get('email')
        if norm_email and attempt_env.is_rate_limited(ip_addr, email=norm_email):
            attempt_env.record_attempt(ip_addr, 'blocked', reason='email_rate_limit', email=norm_email)
            return None, 'rate_limit', 'Too many inquiries from this email address. Please wait before sending again.'

        attachment_commands, att_err = self._extract_safe_attachments()
        if att_err:
            attempt_env.record_attempt(ip_addr, 'blocked', reason='attachment', email=norm_email)
            return None, 'validation', att_err

        if not request.env['portfolio.contact.nonce'].consume_nonce(nonce, ttl_seconds=_CONTACT_MAX_AGE_SECONDS):
            attempt_env.record_attempt(ip_addr, 'blocked', reason='replay', email=norm_email)
            return None, 'guard_expired', 'This submission token has already been used. Please try sending again.'

        user_agent = (request.httprequest.headers.get('User-Agent') or '')[:250]
        referer_path = urlparse(request.httprequest.headers.get('Referer') or '').path[:160]

        record = request.env['portfolio.contact'].sudo().create({
            **cleaned,
            'attachment_ids': attachment_commands,
            'source_ip': ip_addr[:64],
            'source_page': referer_path or request.httprequest.path[:160],
            'user_agent': user_agent or False,
        })
        attempt_env.record_attempt(ip_addr, 'ok', reason='accepted', email=norm_email)
        return record, None, None

    @http.route('/contact/submit/ajax', type='http', auth='public', methods=['POST'], website=True, csrf=True)
    def contact_submit_ajax(self, **kw):
        """Handle AJAX contact form submission with multi-layer bot protection."""
        try:
            _record, error_code, error_msg = self._create_contact_record(kw)
            if error_code == 'honeypot':
                return request.make_json_response({'success': True})
            if error_code == 'rate_limit':
                return request.make_json_response({
                    'success': False,
                    'error': error_msg,
                    'code': error_code,
                }, status=429)
            if error_code:
                payload = {
                    'success': False,
                    'error': error_msg or 'Security verification failed. Please try again.',
                    'code': error_code,
                }
                if error_code in ('guard_expired', 'too_fast', 'validation', 'captcha'):
                    payload['next_guard'] = self._generate_contact_guard()
                status_code = 403 if error_code == 'origin' else 400
                return request.make_json_response(payload, status=status_code)

            return request.make_json_response({
                'success': True,
                'next_guard': self._generate_contact_guard(),
                'csrf_token': request.csrf_token(),
            })
        except Exception as err:
            _logger.exception('Failed to process AJAX contact submission: %s', err)
            return request.make_json_response({
                'success': False,
                'error': 'Something went wrong, Please try again!',
            }, status=500)

    @http.route('/contact/submit', type='http', auth='public', methods=['POST'], website=True, csrf=True)
    def contact_submit(self, **kw):
        redirect_url = self._safe_redirect_path(kw.get('redirect_url'), default='/contact?submitted=1')
        error_url = self._safe_redirect_path(
            redirect_url.replace('?submitted=1', '').replace('&submitted=1', '').replace('submitted=1', ''),
            default='/contact',
        )

        try:
            _record, error_code, _error_msg = self._create_contact_record(kw)
            if error_code == 'honeypot':
                return request.redirect(redirect_url)
            if error_code == 'captcha':
                sep = '&' if '?' in error_url else '?'
                return request.redirect(f'{error_url}{sep}error=captcha')
            if error_code:
                return request.redirect(error_url)
            return request.redirect(redirect_url)
        except Exception as err:
            _logger.exception('Exception occurred during contact creation: %s', err)
            return request.redirect(error_url)

    @http.route('/portfolio/contact/action/<int:contact_id>/<string:action_type>', type='http', auth='public', website=True, sitemap=False)
    def contact_email_action(self, contact_id, action_type, token=None, **kw):
        if not token:
            return request.render('portfolio_base.portfolio_contact_action_result', {
                'status_title': 'Access Denied',
                'status_message': 'Invalid or expired security link.',
                'is_error': True,
            })

        contact = request.env['portfolio.contact'].sudo().browse(contact_id).exists()
        if not contact or not contact.access_token or not consteq(contact.access_token, token):
            return request.render('portfolio_base.portfolio_contact_action_result', {
                'status_title': 'Access Denied',
                'status_message': 'Invalid or expired security link.',
                'is_error': True,
            })

        if action_type == 'progress':
            contact.state = 'in_progress'
            contact.access_token = False
            message = 'Query marked as In Progress.'
        elif action_type == 'delete':
            contact.unlink()
            message = 'Query successfully deleted.'
        else:
            return request.render('portfolio_base.portfolio_contact_action_result', {
                'status_title': 'Invalid Action',
                'status_message': 'Invalid action type.',
                'is_error': True,
            })

        return request.render('portfolio_base.portfolio_contact_action_result', {
            'status_title': 'Success',
            'status_message': message,
            'is_error': False,
        })
