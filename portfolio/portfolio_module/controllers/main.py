from html import escape
import json
import re

from markupsafe import Markup

from odoo import http
from odoo.http import request
from odoo.tools import html2plaintext
from odoo.tools.misc import str2bool

from odoo.addons.portfolio_base.controllers.main import PortfolioController

# soft background pairs and mock window accent for the "Recent work" cards
WORK_COLORS = [
    ('#fde4ee', '#e5d6ff', '#8b3dff'),
    ('#e5d6ff', '#fbe3ef', '#e8590c'),
    ('#dbe8ff', '#efe0ff', '#2f6bff'),
    ('#ffe9d6', '#f3dcff', '#0f9d8a'),
]
APP_COLORS = {
    'Point of Sale': '#f2994a',
    'Sales': '#eb5757',
    'CRM': '#20a39e',
    'Discuss': '#f2711c',
    'Improvements': '#5b8cff',
    'Website': '#2d9cdb',
    'eCommerce': '#9b51e0',
    'Accounting': '#16a085',
    'Inventory': '#e67e22',
    'Purchase': '#3f8efc',
    'Manufacturing': '#c0392b',
    'Project': '#27ae60',
    'Employees': '#8e44ad',
}
APP_PALETTE = ['#ff6b9d', '#00b894', '#6c5ce7', '#fdcb6e', '#0984e3', '#e17055']
HOME_TITLE = 'Freelance Odoo Developer & Technical Consultant | %s'
HOME_DESC = (
    'Odoo Developer & Technical Consultant %s builds custom Odoo modules, '
    'ERP implementation, migration, API integrations, eCommerce, POS & Accounting.'
)

_IMG_RE = re.compile(r'<img\b([^>]*?)(/?)>', re.IGNORECASE)
_ALT_RE = re.compile(r'\balt\s*=\s*(["\'])(.*?)\1', re.IGNORECASE | re.DOTALL)
_LOADING_RE = re.compile(r'\bloading\s*=', re.IGNORECASE)
_DECODING_RE = re.compile(r'\bdecoding\s*=', re.IGNORECASE)


def extract_id_from_slug(slug_str):
    try:
        return int(slug_str)
    except ValueError:
        pass
    try:
        return int(slug_str.split('-')[-1])
    except (ValueError, IndexError, AttributeError):
        return False


def _split_number(value, default):
    """'2+' -> ('2', '+'), '900' -> ('900', ''), '' -> default."""
    match = re.match(r'^\s*(\d+)\s*(.*)$', value or '')
    if not match:
        match = re.match(r'^\s*(\d+)\s*(.*)$', default)
    return match.group(1), match.group(2).strip()


def _tech_name(name):
    """Turn a module display name into an Odoo-style snake_case identifier."""
    slug = re.sub(r'[^a-z0-9]+', '_', (name or '').lower()).strip('_')
    return slug or 'custom_module'


def _seo_desc(text, fallback='', limit=160):
    """Normalize whitespace and trim meta description cleanly at word boundaries."""
    cleaned = re.sub(r'\s+', ' ', (text or '')).strip()
    if not cleaned:
        cleaned = re.sub(r'\s+', ' ', (fallback or '')).strip()
    if len(cleaned) <= limit:
        return cleaned
    cut = cleaned[: limit - 1].rsplit(' ', 1)[0].rstrip('.,;:-')
    return (cut or cleaned[: limit - 1]) + '…'


def _detail_title(mod_name, version, owner):
    """Build a concise, properly spaced SEO title for a module detail page."""
    if version:
        return '%s – Odoo %s Module | %s' % (mod_name, version, owner)
    return '%s – Odoo Module | %s' % (mod_name, owner)


def _seo_rich_html(raw_html, module_name):
    """Ensure rich-text module screenshots include fallback alt, lazy loading and async decoding."""
    if not raw_html:
        return ''
    fallback_alt = escape('%s — Odoo module screenshot' % (module_name or 'Odoo module'), quote=True)

    def _enhance_img(match):
        attrs, slash = match.group(1), match.group(2)
        alt_match = _ALT_RE.search(attrs)
        if not alt_match:
            attrs += ' alt="%s"' % fallback_alt
        elif not alt_match.group(2).strip():
            attrs = attrs[:alt_match.start()] + 'alt="%s"' % fallback_alt + attrs[alt_match.end():]
        if not _LOADING_RE.search(attrs):
            attrs += ' loading="lazy"'
        if not _DECODING_RE.search(attrs):
            attrs += ' decoding="async"'
        return '<img%s%s>' % (attrs, slash)

    return _IMG_RE.sub(_enhance_img, str(raw_html))


def _safe_json(data):
    """JSON that is safe inside a <script> tag."""
    text = json.dumps(data, ensure_ascii=False)
    text = text.replace('<', '\\u003c').replace('>', '\\u003e').replace('&', '\\u0026')
    return Markup(text)


def _sitemap_my_modules(env, rule, qs):
    """Yield the modules listing page for /sitemap.xml."""
    if not qs or qs.lower() in '/my-modules':
        latest = env['portfolio.module'].sudo().search([], order='write_date desc', limit=1)
        entry = {'loc': '/my-modules', 'priority': 0.9}
        if latest and latest.write_date:
            entry['lastmod'] = latest.write_date.date()
        yield entry


def _sitemap_module_detail(env, rule, qs):
    """Yield every published portfolio module detail URL for /sitemap.xml."""
    for mod in env['portfolio.module'].sudo().search([], order='sequence, id'):
        url = mod._amul_url()
        if not qs or qs.lower() in url.lower() or qs.lower() in (mod.name or '').lower():
            entry = {'loc': url, 'priority': 0.8}
            if mod.write_date:
                entry['lastmod'] = mod.write_date.date()
            yield entry


class AmulPortfolioSite:
    """Shared rendering for home, all modules listing, and module detail pages."""

    @staticmethod
    def _amul_values(route='home', module=None):
        env = request.env
        profile = env['portfolio.profile'].sudo().search([], limit=1)
        modules = env['portfolio.module'].sudo().search([])
        website = getattr(request, 'website', False)
        website_id_num = website.id if website else 1
        raw_base = (website.domain if website and website.domain else '') or request.httprequest.url_root
        if raw_base and not raw_base.startswith(('http://', 'https://')):
            raw_base = 'https://' + raw_base
        base = raw_base.rstrip('/')

        name = profile.name or 'Amul Babariya'
        first_name = name.split()[0]
        initials = ''.join(p[0] for p in name.split()[:2]).upper()
        avatar = '/web/image/portfolio.profile/%s/image_256' % profile.id if profile and profile.image_1920 else False

        app_palette = dict(APP_COLORS)
        pal_idx = 0
        data_modules = []
        ssr_modules = []
        ab_detail = None

        for idx, mod in enumerate(modules):
            apps = mod._amul_app_names() or ['Odoo']
            for app_name in apps:
                if app_name not in app_palette:
                    app_palette[app_name] = '#8b3dff' if app_name == 'Odoo' else APP_PALETTE[pal_idx % len(APP_PALETTE)]
                    pal_idx += 1

            primary_app = apps[0]
            color = app_palette.get(primary_app, '#8b3dff')
            long_html = mod.long_description
            plain_long = html2plaintext(long_html).strip() if long_html else ''
            has_long = bool(plain_long)
            clean_html = _seo_rich_html(long_html, mod.name) if has_long else ''
            desc = mod.client_benefit or mod.short_description or plain_long or ''
            tech = mod.tag_ids.mapped('name')
            ver = mod.version or ''
            img_path = '/web/image/portfolio.module/%s/image' % mod.id if mod.image else ''
            url = mod._amul_url()

            data_modules.append({
                'id': mod.id,
                'name': mod.name,
                'ver': ver,
                'apps': apps,
                'desc': desc,
                'img': img_path,
                'url': url,
                'appsUrl': mod.odoo_apps_url or '',
                'detail': {
                    'tagline': mod.short_description or mod.client_benefit or '',
                    'tech': tech,
                    'html': clean_html,
                },
            })

            ver_label = 'Odoo %s' % ver if ver else 'Odoo Custom'
            apps_str = ', '.join(apps)
            tech_str = ', '.join(tech) if tech else 'Python, XML'
            is_pos = bool(re.search(r'point of sale|restaurant|pos', primary_app, re.I))
            is_grid = is_pos or bool(re.search(r'website|ecommerce', primary_app, re.I))
            c_meta = (('Odoo %s · ' % ver) if ver else '') + (primary_app or 'Custom Module')
            img_alt = '%s — %s custom module by %s' % (mod.name, ver_label, name)

            ssr_item = {
                'id': mod.id,
                'name': mod.name,
                'ver': ver,
                'ver_label': ver_label,
                'apps': apps,
                'apps_str': apps_str,
                'primary_app': primary_app,
                'app_pills': [{'name': a, 'color': app_palette.get(a, color)} for a in apps],
                'tech': tech,
                'tech_str': tech_str,
                'desc': desc,
                'tagline': mod.short_description or mod.client_benefit or desc,
                'img': img_path,
                'img_alt': img_alt,
                'url': url,
                'appsUrl': mod.odoo_apps_url or '',
                'color': color,
                'c_meta': c_meta,
                'is_pos': is_pos,
                'is_grid': is_grid,
                'html': Markup(clean_html) if clean_html else False,
            }
            ssr_modules.append(ssr_item)

        if route == 'detail' and module:
            mod_ids = [item['id'] for item in ssr_modules]
            if module.id in mod_ids:
                cur_idx = mod_ids.index(module.id)
                ab_detail = dict(ssr_modules[cur_idx])
                ab_detail['next'] = ssr_modules[(cur_idx + 1) % len(ssr_modules)]

        featured = modules.filtered('is_featured')
        ab_featured = []
        for i, mod in enumerate(featured):
            apps = mod._amul_app_names()
            c1, c2, mk = WORK_COLORS[i % 4]
            short_ver = mod.version[:-2] if mod.version and mod.version.endswith('.0') else (mod.version or '')
            ab_featured.append({
                'name': mod.name,
                'tech_name': _tech_name(mod.name),
                'desc': mod.client_benefit or mod.short_description or '',
                'app': apps[0] if apps else 'Module',
                'ver': mod.version or '',
                'ready_label': 'Ready for Odoo %s' % short_ver if short_ver else 'Ready for Odoo',
                'tags': (apps[:1] + mod.tag_ids.filtered(lambda t: t.name != 'Odoo').mapped('name'))[:3],
                'url': mod._amul_url(),
                'c1': c1,
                'c2': c2,
                'mk': mk,
            })

        def _social_url(value):
            if not value or not value.strip():
                return False
            cleaned = value.strip()
            return cleaned if cleaned.startswith(('http://', 'https://')) else 'https://' + cleaned

        linkedin_url = _social_url(profile.linkedin_url)
        github_url = _social_url(profile.github_url)
        same_as = [u for u in (linkedin_url, github_url) if u]
        email = profile.email or 'amulbabariya07@gmail.com'
        profile_og = (
            base + '/web/image/portfolio.profile/%s/image_512' % profile.id
            if profile and profile.image_1920
            else base + '/portfolio_module/static/img/module_icon.png'
        )

        title = _seo_desc(HOME_TITLE % name, limit=70)
        meta_desc = _seo_desc(HOME_DESC % name)
        canonical = base + '/'
        og_type = 'website'
        og_image = profile_og
        og_image_alt = '%s — Freelance Odoo Developer & Technical Consultant' % name
        meta_keywords = (
            'Odoo Developer, Odoo Technical Consultant, Odoo ERP Developer, Freelance Odoo Developer, '
            'Odoo Customization, Odoo Implementation, Odoo Integration, Odoo Migration, '
            'Odoo Custom Modules, Odoo OWL Development, Odoo Python Developer'
        )

        if route == 'modules':
            title = 'Odoo Custom Modules & ERP Addons (%s) | %s' % (len(modules), name)
            meta_desc = _seo_desc(
                'Explore %s custom Odoo modules for POS, CRM, Sales, Discuss, Website & eCommerce by %s — '
                'Freelance Odoo Developer & Technical Consultant.' % (len(modules), name)
            )
            canonical = base + '/my-modules'
            og_image_alt = 'Custom Odoo Modules Directory by %s' % name
            meta_keywords = (
                'Odoo Custom Modules, Odoo Development Services, Odoo Website Development, '
                'Odoo eCommerce Development, Odoo Backend Development, Odoo Frontend Development, %s' % name
            )
        elif route == 'detail' and module:
            title = _detail_title(module.name, module.version or '', name)
            plain_mod_long = html2plaintext(module.long_description).strip() if module.long_description else ''
            base_desc = module.client_benefit or module.short_description or plain_mod_long
            if base_desc and len(base_desc) < 100 and ab_detail:
                extra = 'Custom %s module for %s by Odoo Developer %s.' % (
                    ab_detail['ver_label'], ab_detail['apps_str'], name
                )
                base_desc = '%s %s' % (base_desc, extra) if base_desc.endswith('.') else '%s. %s' % (base_desc, extra)
            meta_desc = _seo_desc(base_desc, HOME_DESC % name)
            canonical = base + module._amul_url()
            og_type = 'article'
            if module.image:
                og_image = base + '/web/image/portfolio.module/%s/image' % module.id
            og_image_alt = ab_detail['img_alt'] if ab_detail else '%s — Odoo Module' % module.name
            kw_terms = [module.name, ('Odoo %s' % module.version) if module.version else 'Odoo', 'Odoo Custom Modules']
            kw_terms.extend((ab_detail['apps'] if ab_detail else [])[:3])
            kw_terms.extend((ab_detail['tech'] if ab_detail else [])[:4])
            meta_keywords = ', '.join(dict.fromkeys(kw_terms))

        person_id = base + '/#person'
        website_id = base + '/#website'
        person_node = {
            '@type': 'Person',
            '@id': person_id,
            'name': name,
            'jobTitle': 'Odoo Developer & Technical Consultant',
            'url': base + '/',
            'image': profile_og,
            'email': 'mailto:%s' % email,
            'knowsAbout': [
                'Odoo', 'Odoo 19', 'Odoo ERP Solutions', 'Python', 'OWL (Odoo Web Library)',
                'JavaScript', 'PostgreSQL', 'XML & QWeb', 'Custom Odoo Module Development',
                'Odoo Customization', 'Odoo ERP Implementation', 'Odoo Third-Party Integration',
                'Odoo Upgrade & Migration', 'Odoo Website & eCommerce Development',
                'Odoo Point of Sale', 'Odoo Accounting', 'Odoo Manufacturing', 'Odoo HR & Payroll',
            ],
        }
        if same_as:
            person_node['sameAs'] = same_as

        website_node = {
            '@type': 'WebSite',
            '@id': website_id,
            'name': '%s — Odoo Developer & Technical Consultant' % name,
            'url': base + '/',
            'publisher': {'@id': person_id},
            'inLanguage': 'en',
        }

        service_names = [
            'Odoo Development & Customization',
            'Third-Party & REST API Integrations',
            'Odoo Upgrade & Migration (13 to 19)',
            'Odoo eCommerce & Website Development',
            'Odoo ERP Implementation',
            'Custom Odoo Module Development',
            'Odoo Frontend (OWL) & Backend (Python) Development',
            'End-to-End Odoo Business Solutions',
        ]

        graph = [person_node, website_node]
        if route == 'home':
            profile_page_node = {
                '@type': 'ProfilePage',
                '@id': canonical + '#webpage',
                'url': canonical,
                'name': title,
                'description': meta_desc,
                'isPartOf': {'@id': website_id},
                'mainEntity': {'@id': person_id},
                'about': {'@id': person_id},
                'inLanguage': 'en',
            }
            if profile and profile.write_date:
                profile_page_node['dateModified'] = profile.write_date.isoformat()
            graph.extend([
                profile_page_node,
                {
                    '@type': 'ProfessionalService',
                    '@id': base + '/#service',
                    'name': '%s – Odoo Development Services' % name,
                    'url': base + '/',
                    'provider': {'@id': person_id},
                    'description': 'Custom Odoo module development, Odoo customization, third-party API integrations, ERP implementation and Odoo migrations.',
                    'serviceType': service_names,
                    'hasOfferCatalog': {
                        '@type': 'OfferCatalog',
                        'name': 'Odoo Development Services',
                        'itemListElement': [
                            {'@type': 'Offer', 'itemOffered': {'@type': 'Service', 'name': svc}}
                            for svc in service_names
                        ],
                    },
                    'areaServed': 'Worldwide',
                    'priceRange': 'From $10 USD per hour',
                },
                {
                    '@type': 'ItemList',
                    'name': 'Custom Odoo Modules by %s' % name,
                    'numberOfItems': len(ssr_modules),
                    'itemListElement': [
                        {
                            '@type': 'ListItem',
                            'position': i + 1,
                            'name': m['name'],
                            'url': base + m['url'],
                        }
                        for i, m in enumerate(ssr_modules)
                    ],
                },
            ])
        elif route == 'modules':
            breadcrumb_id = canonical + '#breadcrumb'
            graph.extend([
                {
                    '@type': 'CollectionPage',
                    '@id': canonical + '#webpage',
                    'url': canonical,
                    'name': title,
                    'description': meta_desc,
                    'isPartOf': {'@id': website_id},
                    'breadcrumb': {'@id': breadcrumb_id},
                    'inLanguage': 'en',
                },
                {
                    '@type': 'BreadcrumbList',
                    '@id': breadcrumb_id,
                    'itemListElement': [
                        {'@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': base + '/'},
                        {'@type': 'ListItem', 'position': 2, 'name': 'All Odoo Modules', 'item': canonical},
                    ],
                },
                {
                    '@type': 'ItemList',
                    'name': 'All Custom Odoo Modules',
                    'numberOfItems': len(ssr_modules),
                    'itemListElement': [
                        {
                            '@type': 'ListItem',
                            'position': i + 1,
                            'name': m['name'],
                            'description': m['desc'],
                            'url': base + m['url'],
                        }
                        for i, m in enumerate(ssr_modules)
                    ],
                },
            ])
        elif route == 'detail' and module:
            breadcrumb_id = canonical + '#breadcrumb'
            page_node = {
                '@type': 'WebPage',
                '@id': canonical + '#webpage',
                'url': canonical,
                'name': title,
                'description': meta_desc,
                'isPartOf': {'@id': website_id},
                'breadcrumb': {'@id': breadcrumb_id},
                'inLanguage': 'en',
            }
            if module.write_date:
                page_node['dateModified'] = module.write_date.isoformat()
            app_node = {
                '@type': ['SoftwareApplication', 'SoftwareSourceCode'],
                'name': module.name,
                'applicationCategory': 'BusinessApplication',
                'operatingSystem': 'Odoo %s' % module.version if module.version else 'Odoo',
                'softwareVersion': module.version or '19.0',
                'runtimePlatform': 'Odoo %s' % (module.version or '19.0'),
                'programmingLanguage': ['Python', 'JavaScript', 'XML'],
                'description': meta_desc,
                'url': canonical,
                'author': {'@id': person_id},
                'maintainer': {'@id': person_id},
                'image': og_image,
                'keywords': meta_keywords,
            }
            if module.write_date:
                app_node['dateModified'] = module.write_date.isoformat()
            if github_url:
                app_node['codeRepository'] = github_url
            if module.odoo_apps_url:
                app_node['sameAs'] = module.odoo_apps_url
            graph.extend([
                page_node,
                app_node,
                {
                    '@type': 'BreadcrumbList',
                    '@id': breadcrumb_id,
                    'itemListElement': [
                        {'@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': base + '/'},
                        {'@type': 'ListItem', 'position': 2, 'name': 'All Odoo Modules', 'item': base + '/my-modules'},
                        {'@type': 'ListItem', 'position': 3, 'name': module.name, 'item': canonical},
                    ],
                },
            ])

        jsonld = {'@context': 'https://schema.org', '@graph': graph}

        icp = env['ir.config_parameter'].sudo()
        recaptcha_enabled = str2bool(icp.get_param('enable_recaptcha', default=True))
        recaptcha_key = ((getattr(website, 'recaptcha_public_key', False)
                          or icp.get_param('recaptcha_public_key')) or False) if recaptcha_enabled else False
        raw_ga = (getattr(website, 'google_analytics_key', False) or icp.get_param('amul.ga4_measurement_id')) or ''
        ga_key = re.sub(r'[^A-Za-z0-9_-]', '', raw_ga.strip()) or False
        gsc_meta = (icp.get_param('amul.google_site_verification') or '').strip() or False

        return {
            'ab_route': route,
            'ab_website_id': website_id_num,
            'ab_ga_key': ga_key,
            'ab_gsc_meta': gsc_meta,
            'ab_name': name,
            'ab_first_name': first_name,
            'ab_initials': initials,
            'ab_avatar': avatar,
            'ab_email': email,
            'ab_linkedin': linkedin_url,
            'ab_github': github_url,
            'ab_exp': _split_number(profile.years_experience_display, '2+'),
            'ab_clients': _split_number(profile.worldwide_clients, '900'),
            'ab_mod_count': len(modules),
            'ab_featured': ab_featured,
            'ab_modules': ssr_modules,
            'ab_detail': ab_detail,
            'ab_title': title,
            'ab_meta_desc': meta_desc,
            'ab_meta_keywords': meta_keywords,
            'ab_canonical': canonical,
            'ab_og_type': og_type,
            'ab_og_image': og_image,
            'ab_og_image_alt': og_image_alt,
            'ab_asset_v': '21',
            'ab_turnstile_key': icp.get_param('cf.turnstile_site_key') or False,
            'ab_recaptcha_key': recaptcha_key,
            'ab_contact_guard': PortfolioController._generate_contact_guard(),
            'ab_jsonld': _safe_json(jsonld),
            'ab_json': _safe_json({
                'route': route,
                'routeId': module.id if module else False,
                'owner': name,
                'homeTitle': _seo_desc(HOME_TITLE % name, limit=70),
                'homeDesc': _seo_desc(HOME_DESC % name),
                'modules': data_modules,
            }),
        }

    @classmethod
    def _amul_render(cls, route='home', module=None):
        return request.render('portfolio_module.amul_page', cls._amul_values(route, module))


class PortfolioHomeAmul(PortfolioController):
    """Home page now uses the new one-page design."""

    @http.route()
    def index(self, **kw):
        return AmulPortfolioSite._amul_render('home')


class PortfolioModuleController(http.Controller):

    @http.route('/my-modules', type='http', auth='public', website=True, sitemap=_sitemap_my_modules)
    def my_modules(self, **kw):
        return AmulPortfolioSite._amul_render('modules')

    @http.route(['/my-module', '/my-modules/page/<int:page>'], type='http', auth='public', website=True, sitemap=False)
    def my_modules_redirect(self, page=1, **kw):
        return request.redirect('/my-modules', code=301)

    @http.route('/my-modules/<string:slug_str>', type='http', auth='public', website=True, sitemap=_sitemap_module_detail)
    def module_detail(self, slug_str, **kw):
        module_id = extract_id_from_slug(slug_str)
        if not module_id:
            return request.not_found()
        module = request.env['portfolio.module'].sudo().browse(module_id)
        if not module.exists():
            return request.not_found()
        if slug_str != module._amul_slug():
            return request.redirect(module._amul_url(), code=301)
        return AmulPortfolioSite._amul_render('detail', module)

    @http.route('/my-module/<string:slug_str>', type='http', auth='public', website=True, sitemap=False)
    def module_detail_legacy(self, slug_str, **kw):
        module_id = extract_id_from_slug(slug_str)
        if not module_id:
            return request.not_found()
        module = request.env['portfolio.module'].sudo().browse(module_id)
        if not module.exists():
            return request.not_found()
        return request.redirect(module._amul_url(), code=301)
