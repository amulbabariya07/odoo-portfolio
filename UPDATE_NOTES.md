# Amul Portfolio – new design (Odoo 19)

## What changed (only `portfolio/portfolio_module`)
- `/`, `/my-modules`, `/my-modules/<slug>` now render the new one-page GSAP design
  (`views/amul_templates.xml`, `static/src/amul/`). GSAP + fonts are bundled locally.
- Modules list, filters, search and the detail page read live data from **Portfolio Module**
  (name, short description, long description, image, version, apps, tags).
- "Recent work" shows modules with **Show on Home Page** on (first 4 by sequence).
- New fields on Portfolio Module: **Client Benefit** (friendly card line) and
  **Odoo Apps Store URL** (shows "View on Odoo Apps" button when filled).
- Hero name/photo, email, LinkedIn, GitHub, experience, clients come from **Portfolio Profile**.
- Contact form posts to the existing `/contact/submit/ajax` → creates `portfolio.contact`
  (Turnstile / reCAPTCHA keys are picked up automatically if configured).
- `portfolio_base` code is unchanged; old templates are kept (not used on these routes).

## Install on your server
1. Replace the `portfolio_module` folder with the new one.
2. Restart Odoo.
3. Apps → Portfolio Modules → Upgrade  (or `odoo-bin -u portfolio_module -d <db>`).
4. Hard refresh the website (Ctrl/Cmd + Shift + R).

Editing content: Portfolio Module → Modules (cards/detail), Portfolio → Profile (hero numbers, links).
