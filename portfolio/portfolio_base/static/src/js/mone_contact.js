/** @odoo-module **/

import { Interaction } from "@web/public/interaction";
import { registry } from "@web/core/registry";

export class MoneContactAndMap extends Interaction {
    static selector = "#mone-portfolio-root";

    start() {
        this._initContactForm();
        this._initMap();
    }

    _initContactForm() {
        const form = this.el.querySelector("#mone-contactform");
        if (!form) {
            return;
        }

        const successEl = this.el.querySelector("#mone-contact-success");
        const errorEl = this.el.querySelector("#mone-contact-error");
        const guard = window.PortfolioContactGuard;
        if (guard) {
            guard.attach(form);
        }

        this.addListener(form, "submit", (ev) => {
            ev.preventDefault();

            const requiredFields = form.querySelectorAll("[required]");
            let hasMissing = false;
            requiredFields.forEach((field) => {
                if (!field.value.trim()) {
                    field.classList.add("mone-error-color");
                    hasMissing = true;
                } else {
                    field.classList.remove("mone-error-color");
                }
            });

            if (hasMissing) {
                return;
            }

            if (successEl) {
                successEl.classList.remove("mone-show-result");
            }
            if (errorEl) {
                errorEl.classList.remove("mone-show-result");
            }

            const submitBtn = form.querySelector("button[type='submit']");
            if (submitBtn) {
                submitBtn.disabled = true;
            }

            const runSubmit = async () => {
                try {
                    const response = await fetch(form.getAttribute("action") || "/contact/submit/ajax", {
                        method: "POST",
                        body: new FormData(form),
                        credentials: "same-origin",
                    });
                    const payload = await response.json().catch(() => ({ success: false }));

                    if (response.ok && payload.success) {
                        if (successEl) {
                            successEl.classList.add("mone-show-result");
                        }
                        form.reset();
                        if (guard) {
                            guard.applyResponse(form, payload);
                        }
                        if (window.turnstile && typeof window.turnstile.reset === "function") {
                            window.turnstile.reset();
                        }
                    } else {
                        if (guard) {
                            guard.applyResponse(form, payload);
                        }
                        if (errorEl) {
                            if (payload.error) {
                                errorEl.textContent = payload.error;
                            }
                            errorEl.classList.add("mone-show-result");
                        }
                    }
                } catch {
                    if (errorEl) {
                        errorEl.classList.add("mone-show-result");
                    }
                } finally {
                    if (submitBtn) {
                        submitBtn.disabled = false;
                    }
                }
            };

            if (guard) {
                guard.prepare(form, runSubmit);
            } else {
                runSubmit();
            }
        });
    }

    _initMap() {
        const mapEl = this.el.querySelector("#mone-map1");
        if (!mapEl) {
            return;
        }

        const lat = parseFloat(mapEl.dataset.latitude || "51.513569");
        const lng = parseFloat(mapEl.dataset.longitude || "-0.123443");
        const apiKey = (mapEl.dataset.apiKey || "").trim();

        if (apiKey && apiKey !== "YOUR_API_KEY") {
            this._loadGoogleMaps(apiKey, () => {
                if (typeof window.GMaps !== "undefined") {
                    const map = new window.GMaps({
                        el: "#mone-map1",
                        lat,
                        lng,
                        zoom: 16,
                        scrollwheel: false,
                        styles: [],
                    });
                    map.addMarker({ lat, lng });
                }
            });
            return;
        }

        this._renderOpenStreetMapFallback(mapEl, lat, lng);
    }

    _loadGoogleMaps(apiKey, onReady) {
        if (window.google && window.google.maps) {
            onReady();
            return;
        }
        const script = document.createElement("script");
        script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}`;
        script.async = true;
        script.defer = true;
        script.onload = onReady;
        document.head.appendChild(script);
    }

    _renderOpenStreetMapFallback(mapEl, lat, lng) {
        const src = `https://maps.google.com/maps?q=${encodeURIComponent(`${lat},${lng}`)}&z=15&output=embed`;
        const iframe = document.createElement("iframe");
        iframe.className = "mone-gmap-iframe";
        iframe.src = src;
        iframe.title = "Location Map";
        mapEl.replaceChildren(iframe);
    }
}

registry.category("public.interactions").add("portfolio_base.mone_contact_and_map", MoneContactAndMap);
