/** @odoo-module **/

import { Interaction } from "@web/public/interaction";
import { registry } from "@web/core/registry";

export class MonePreloaderCursor extends Interaction {
    static selector = "#mone-portfolio-root";

    start() {
        this.cursorEl = this.el.querySelector("#mone-cursor");
        this.scrollTopBtn = this.el.querySelector("#mone-scrolltotop");

        this._finishPreloader();
        this._initCursor();
        this._initScrollToTop();
    }

    _finishPreloader() {
        const bodyEl = this.el.ownerDocument.body;
        const markLoaded = () => {
            bodyEl.classList.add("mone-loaded");
        };
        if (document.readyState === "complete") {
            markLoaded();
        } else {
            this.addListener(window, "load", markLoaded, { once: true });
        }
    }

    _initCursor() {
        if (!this.cursorEl) {
            return;
        }
        this.addListener(document, "mousemove", (ev) => {
            this.cursorEl.style.setProperty("--mone-cursor-x", `${ev.clientX}px`);
            this.cursorEl.style.setProperty("--mone-cursor-y", `${ev.clientY}px`);
        });

        const interactiveSelector = "a, button, input, textarea, .mone-cursor-link";
        this.addListener(document, "mouseover", (ev) => {
            if (ev.target.closest(interactiveSelector)) {
                this.cursorEl.classList.add("mone-scale-cursor");
            }
        });
        this.addListener(document, "mouseout", (ev) => {
            const fromInteractive = ev.target.closest(interactiveSelector);
            const toInteractive = ev.relatedTarget ? ev.relatedTarget.closest(interactiveSelector) : null;
            if (fromInteractive && fromInteractive !== toInteractive) {
                this.cursorEl.classList.remove("mone-scale-cursor");
            }
        });
    }

    _initScrollToTop() {
        if (!this.scrollTopBtn) {
            return;
        }
        const updateVisibility = () => {
            if (window.scrollY > 700) {
                this.scrollTopBtn.classList.add("mone-show");
            } else {
                this.scrollTopBtn.classList.remove("mone-show");
            }
        };
        updateVisibility();
        this.addListener(window, "scroll", updateVisibility, { passive: true });

        const scrollLink = this.scrollTopBtn.querySelector("a");
        if (scrollLink) {
            this.addListener(scrollLink, "click", (ev) => {
                ev.preventDefault();
                window.scrollTo({ top: 0, behavior: "smooth" });
            });
        }
    }
}

registry.category("public.interactions").add("portfolio_base.mone_preloader_cursor", MonePreloaderCursor);
