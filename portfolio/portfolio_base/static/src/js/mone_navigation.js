/** @odoo-module **/

import { Interaction } from "@web/public/interaction";
import { registry } from "@web/core/registry";

export class MoneNavigation extends Interaction {
    static selector = "#mone-portfolio-root";

    start() {
        this.navBox = this.el.querySelector("#mone-nav-box");
        this.toggleBtn = this.el.querySelector("#mone-nav-toggle");
        this.navLinks = [...this.el.querySelectorAll("#mone-nav-box .mone-nav-link")];

        this._bindMenuToggle();
        this._bindAnchorScrolling();
        this._bindScrollSpy();
    }

    _bindMenuToggle() {
        if (!this.navBox || !this.toggleBtn) {
            return;
        }
        this.addListener(this.toggleBtn, "click", (ev) => {
            ev.stopPropagation();
            const isOpen = this.navBox.classList.toggle("mone-show");
            this.toggleBtn.classList.toggle("mone-active", isOpen);
        });

        this.addListener(document, "click", (ev) => {
            if (!ev.target.closest("#mone-nav-box, #mone-nav-toggle")) {
                this.navBox.classList.remove("mone-show");
                this.toggleBtn.classList.remove("mone-active");
            }
        });
    }

    _bindAnchorScrolling() {
        const anchorLinks = this.el.querySelectorAll("a[href^='#mone-']");
        anchorLinks.forEach((link) => {
            this.addListener(link, "click", (ev) => {
                const targetId = link.getAttribute("href");
                if (!targetId || targetId === "#") {
                    return;
                }
                const targetEl = document.querySelector(targetId);
                if (targetEl) {
                    ev.preventDefault();
                    targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
                    if (this.navBox && this.toggleBtn) {
                        this.navBox.classList.remove("mone-show");
                        this.toggleBtn.classList.remove("mone-active");
                    }
                }
            });
        });
    }

    _bindScrollSpy() {
        const sectionLinks = this.navLinks
            .map((link) => {
                const href = link.getAttribute("href") || "";
                if (!href.startsWith("#")) {
                    return null;
                }
                const section = document.querySelector(href);
                return section ? { link, section } : null;
            })
            .filter(Boolean);

        if (!sectionLinks.length) {
            return;
        }

        const updateActiveLink = () => {
            const scrollMarker = window.scrollY + window.innerHeight * 0.35;
            let activeEntry = sectionLinks[0];
            for (const entry of sectionLinks) {
                const top = entry.section.getBoundingClientRect().top + window.scrollY;
                if (top <= scrollMarker) {
                    activeEntry = entry;
                }
            }
            for (const entry of sectionLinks) {
                entry.link.classList.toggle("active", entry === activeEntry);
            }
        };

        updateActiveLink();
        this.addListener(window, "scroll", updateActiveLink, { passive: true });
    }
}

registry.category("public.interactions").add("portfolio_base.mone_navigation", MoneNavigation);
