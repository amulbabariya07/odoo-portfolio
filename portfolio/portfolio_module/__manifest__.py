{
    'name': 'Portfolio Modules',
    'version': '19.0.2.0.0',
    'author': 'Amul Babariya',
    'category': 'Website',
    'summary': 'Showcase your custom Odoo modules on your portfolio website.',
    'depends': ['website', 'mail', 'mass_mailing', 'portfolio_base'],
    'data': [
        'security/ir.model.access.csv',
        'data/mail_template_engagement.xml',
        'data/mail_template_welcome.xml',
        'views/portfolio_module_views.xml',
        'views/portfolio_module_templates.xml',
        'views/my_clients_views.xml',
        'views/email_temp_views.xml',
        'views/amul_templates.xml',
        'data/amul_portfolio_data.xml',
    ],
    'assets': {
        'web.assets_frontend': [
            'portfolio_module/static/src/css/portfolio_module.css',
        ],
    },
    'installable': True,
    'application': False,
    'license': 'LGPL-3',
}
