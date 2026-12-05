/** @odoo-module **/

import { Interaction } from "@web/public/interaction";
import { registry } from "@web/core/registry";

export class MoneAnimations extends Interaction {
    static selector = "#mone-portfolio-root";

    start() {
        this.bodyEl = this.el.ownerDocument.body;
        this._rafParallaxId = null;
        this._counterRafIds = [];
        this._timers = [];
        this._scrollObserver = null;
        this._bodyClassObserver = null;
        this._countersStarted = false;

        const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const isEditor = this.bodyEl && this.bodyEl.classList.contains("editor_enable");
        if (reducedMotion || isEditor) {
            this._revealAllImmediately();
            return;
        }

        this._initScrollReveal();
        this._scheduleCountersWhenLoaded();
        this._initHeroParallax();
    }

    destroy() {
        if (this._scrollObserver) {
            this._scrollObserver.disconnect();
            this._scrollObserver = null;
        }
        if (this._bodyClassObserver) {
            this._bodyClassObserver.disconnect();
            this._bodyClassObserver = null;
        }
        if (this._rafParallaxId) {
            window.cancelAnimationFrame(this._rafParallaxId);
            this._rafParallaxId = null;
        }
        for (const id of this._counterRafIds) {
            window.cancelAnimationFrame(id);
        }
        this._counterRafIds = [];
        for (const tid of this._timers) {
            window.clearTimeout(tid);
        }
        this._timers = [];
        super.destroy();
    }

    _revealAllImmediately() {
        const items = this.el.querySelectorAll(".mone-anim-reveal");
        for (const item of items) {
            item.classList.add("mone-in-view");
        }
    }

    _initScrollReveal() {
        const revealItems = [...this.el.querySelectorAll(".mone-anim-reveal")];
        if (!revealItems.length) {
            return;
        }

        if (typeof window.IntersectionObserver !== "function") {
            this._revealAllImmediately();
            return;
        }

        // Pre-mark items already inside or above the initial viewport before enabling hidden state.
        const initialCut = window.innerHeight * 0.96;
        for (const item of revealItems) {
            const rect = item.getBoundingClientRect();
            if (rect.top <= initialCut) {
                item.classList.add("mone-in-view");
            }
        }

        this.el.classList.add("mone-anim-js");

        this._scrollObserver = new window.IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("mone-in-view");
                        this._scrollObserver.unobserve(entry.target);
                    }
                }
            },
            {
                threshold: 0.1,
                rootMargin: "0px 0px -36px 0px",
            }
        );

        for (const item of revealItems) {
            if (!item.classList.contains("mone-in-view")) {
                this._scrollObserver.observe(item);
            }
        }
    }

    _scheduleCountersWhenLoaded() {
        const counters = [...this.el.querySelectorAll(".mone-anim-counter")];
        if (!counters.length) {
            return;
        }

        const startCounters = () => {
            if (this._countersStarted) {
                return;
            }
            this._countersStarted = true;
            if (this._bodyClassObserver) {
                this._bodyClassObserver.disconnect();
                this._bodyClassObserver = null;
            }
            counters.forEach((counterEl, index) => {
                const rawText = (counterEl.textContent || "").trim();
                const parsed = this._parseCounterValue(rawText);
                if (!parsed) {
                    return;
                }
                const tid = window.setTimeout(() => {
                    this._animateCounter(counterEl, parsed);
                }, 260 + index * 140);
                this._timers.push(tid);
            });
        };

        if (this.bodyEl && this.bodyEl.classList.contains("mone-loaded")) {
            startCounters();
            return;
        }

        if (typeof window.MutationObserver === "function" && this.bodyEl) {
            this._bodyClassObserver = new window.MutationObserver(() => {
                if (this.bodyEl.classList.contains("mone-loaded")) {
                    startCounters();
                }
            });
            this._bodyClassObserver.observe(this.bodyEl, {
                attributes: true,
                attributeFilter: ["class"],
            });
        }

        // Safety fallback in case loaded class is delayed
        const fallbackTid = window.setTimeout(startCounters, 1800);
        this._timers.push(fallbackTid);
    }

    _parseCounterValue(text) {
        const match = text.match(/^([^\d.-]*)(-?\d+(?:\.\d+)?)(.*)$/);
        if (!match) {
            return null;
        }
        const value = Number.parseFloat(match[2]);
        if (!Number.isFinite(value)) {
            return null;
        }
        const dotIdx = match[2].indexOf(".");
        const decimals = dotIdx >= 0 ? match[2].length - dotIdx - 1 : 0;
        return {
            prefix: match[1] || "",
            target: value,
            decimals,
            suffix: match[3] || "",
        };
    }

    _animateCounter(el, parsed) {
        const duration = 1350;
        const startTime = window.performance.now();

        const step = (now) => {
            const elapsed = Math.max(0, now - startTime);
            const progress = Math.min(1, elapsed / duration);
            // Smooth easeOutExpo curve for kinetic feel
            const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
            const current = parsed.target * eased;
            const formatted = parsed.decimals > 0
                ? current.toFixed(parsed.decimals)
                : String(Math.round(current));
            el.textContent = `${parsed.prefix}${formatted}${parsed.suffix}`;

            if (progress < 1) {
                const rafId = window.requestAnimationFrame(step);
                this._counterRafIds.push(rafId);
            } else {
                const finalFormatted = parsed.decimals > 0
                    ? parsed.target.toFixed(parsed.decimals)
                    : String(Math.round(parsed.target));
                el.textContent = `${parsed.prefix}${finalFormatted}${parsed.suffix}`;
                el.classList.add("mone-count-done");
            }
        };

        const initialFormatted = parsed.decimals > 0 ? (0).toFixed(parsed.decimals) : "0";
        el.textContent = `${parsed.prefix}${initialFormatted}${parsed.suffix}`;
        const rafId = window.requestAnimationFrame(step);
        this._counterRafIds.push(rafId);
    }

    _initHeroParallax() {
        const isFinePointer = window.matchMedia && window.matchMedia("(pointer: fine)").matches;
        const hasHero = this.el.querySelector(".mone-anim-hero-parallax, .mone-hero-avatar-float");
        if (!isFinePointer || !hasHero) {
            return;
        }

        let targetX = 0;
        let targetY = 0;
        let currentX = 0;
        let currentY = 0;

        const tick = () => {
            currentX += (targetX - currentX) * 0.09;
            currentY += (targetY - currentY) * 0.09;

            this.el.style.setProperty("--mone-hero-px", `${(currentX * 10).toFixed(2)}px`);
            this.el.style.setProperty("--mone-hero-py", `${(currentY * 6).toFixed(2)}px`);
            this.el.style.setProperty("--mone-avatar-px", `${(-currentX * 12).toFixed(2)}px`);
            this.el.style.setProperty("--mone-avatar-py", `${(-currentY * 10).toFixed(2)}px`);

            if (Math.abs(targetX - currentX) > 0.002 || Math.abs(targetY - currentY) > 0.002) {
                this._rafParallaxId = window.requestAnimationFrame(tick);
            } else {
                this._rafParallaxId = null;
            }
        };

        const startTick = () => {
            if (!this._rafParallaxId) {
                this._rafParallaxId = window.requestAnimationFrame(tick);
            }
        };

        this.addListener(this.el.ownerDocument, "mousemove", (ev) => {
            const w = window.innerWidth || 1;
            const h = window.innerHeight || 1;
            targetX = (ev.clientX / w - 0.5) * 2;
            targetY = (ev.clientY / h - 0.5) * 2;
            startTick();
        });

        this.addListener(this.el.ownerDocument, "mouseleave", () => {
            targetX = 0;
            targetY = 0;
            startTick();
        });
    }
}

registry.category("public.interactions").add("portfolio_base.mone_animations", MoneAnimations);
