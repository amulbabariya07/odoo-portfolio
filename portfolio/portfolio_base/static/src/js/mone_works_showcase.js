/** @odoo-module **/

import { Interaction } from "@web/public/interaction";
import { registry } from "@web/core/registry";

export class MoneWorksShowcase extends Interaction {
    static selector = "#mone-portfolio.mone-works";

    start() {
        this.bodyEl = this.el.ownerDocument.body;
        this.slides = [...this.el.querySelectorAll(".mone-work-proj")];
        this.curEl = this.el.querySelector("#mone-works-cur");
        this.totalEl = this.el.querySelector("#mone-works-total");
        this.fillEl = this.el.querySelector("#mone-works-bar-fill");
        this.prevBtn = this.el.querySelector(".mone-works-prev");
        this.nextBtn = this.el.querySelector(".mone-works-next");
        this._rafId = null;
        this._activeIndex = 0;

        const count = this.slides.length;
        if (!count) {
            return;
        }

        this.el.style.setProperty("--mone-works-count", String(count));
        if (this.totalEl) {
            this.totalEl.textContent = String(count).padStart(2, "0");
        }

        const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const isEditor = this.bodyEl && this.bodyEl.classList.contains("editor_enable");
        if (count === 1) {
            this.el.classList.add("mone-works-single");
        }
        if (reducedMotion || isEditor || count <= 1) {
            this.el.classList.add("mone-works-static");
            this._applySingleState();
            return;
        }

        this._bindButtons();
        this._scheduleUpdate();
        this.addListener(window, "scroll", () => this._scheduleUpdate(), { passive: true });
        this.addListener(window, "resize", () => this._scheduleUpdate(), { passive: true });
    }

    destroy() {
        if (this._rafId) {
            window.cancelAnimationFrame(this._rafId);
            this._rafId = null;
        }
        super.destroy();
    }

    _applySingleState() {
        this.slides.forEach((slide) => {
            slide.style.setProperty("--mone-slide-x", "0%");
            slide.style.setProperty("--mone-slide-scale", "1");
            slide.style.setProperty("--mone-slide-opacity", "1");
            slide.classList.remove("mone-work-inactive");
        });
        if (this.curEl) {
            this.curEl.textContent = "01";
        }
        if (this.fillEl) {
            this.fillEl.style.setProperty("--mone-works-progress", "100%");
        }
    }

    _bindButtons() {
        const scrollToIndex = (targetIdx) => {
            const count = this.slides.length;
            if (count <= 1) {
                return;
            }
            const clamped = Math.max(0, Math.min(count - 1, targetIdx));
            const sectionTop = this.el.getBoundingClientRect().top + window.scrollY;
            const scrollable = Math.max(1, this.el.offsetHeight - window.innerHeight);
            const targetProgress = clamped / (count - 1);
            window.scrollTo({
                top: sectionTop + targetProgress * scrollable,
                behavior: "smooth",
            });
        };

        if (this.prevBtn) {
            this.addListener(this.prevBtn, "click", () => scrollToIndex(this._activeIndex - 1));
            this.addListener(this.prevBtn, "keydown", (ev) => {
                if (ev.key === "Enter" || ev.key === " ") {
                    ev.preventDefault();
                    scrollToIndex(this._activeIndex - 1);
                }
            });
        }
        if (this.nextBtn) {
            this.addListener(this.nextBtn, "click", () => scrollToIndex(this._activeIndex + 1));
            this.addListener(this.nextBtn, "keydown", (ev) => {
                if (ev.key === "Enter" || ev.key === " ") {
                    ev.preventDefault();
                    scrollToIndex(this._activeIndex + 1);
                }
            });
        }
    }

    _scheduleUpdate() {
        if (this._rafId) {
            return;
        }
        this._rafId = window.requestAnimationFrame(() => {
            this._rafId = null;
            this._updateSlides();
        });
    }

    _easeInOutCubic(t) {
        return t < 0.5
            ? 4 * t * t * t
            : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    _updateSlides() {
        const count = this.slides.length;
        if (count <= 1) {
            return;
        }
        const rect = this.el.getBoundingClientRect();
        const scrollable = Math.max(1, this.el.offsetHeight - window.innerHeight);
        const progress = Math.max(0, Math.min(1, -rect.top / scrollable));

        if (this.fillEl) {
            this.fillEl.style.setProperty("--mone-works-progress", `${(progress * 100).toFixed(2)}%`);
        }

        const slotPos = progress * (count - 1);
        this._activeIndex = Math.min(count - 1, Math.round(slotPos));
        if (this.curEl) {
            this.curEl.textContent = String(this._activeIndex + 1).padStart(2, "0");
        }

        // Segment i -> i+1: slight dwell at ends (0.14..0.86) so each card rests crisply in view
        const segIdx = Math.min(count - 2, Math.floor(slotPos));
        const segLocal = slotPos - segIdx;
        const moveT = segLocal <= 0.14
            ? 0
            : segLocal >= 0.86
                ? 1
                : this._easeInOutCubic((segLocal - 0.14) / 0.72);

        this.slides.forEach((slide, idx) => {
            let xPct = 0;
            let scale = 1;
            let opacity = 1;

            if (idx < segIdx) {
                xPct = -115;
                scale = 0.82;
                opacity = 0;
            } else if (idx === segIdx) {
                xPct = -115 * moveT;
                scale = 1 - 0.18 * moveT;
                opacity = 1 - moveT;
            } else if (idx === segIdx + 1) {
                xPct = 115 * (1 - moveT);
                scale = 0.82 + 0.18 * moveT;
                opacity = moveT;
            } else {
                xPct = 115;
                scale = 0.82;
                opacity = 0;
            }

            slide.style.setProperty("--mone-slide-x", `${xPct.toFixed(2)}%`);
            slide.style.setProperty("--mone-slide-scale", scale.toFixed(4));
            slide.style.setProperty("--mone-slide-opacity", opacity.toFixed(4));
            slide.classList.toggle("mone-work-inactive", opacity < 0.25);
        });
    }
}

registry.category("public.interactions").add("portfolio_base.mone_works_showcase", MoneWorksShowcase);
