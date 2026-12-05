/** @odoo-module **/

import { Interaction } from "@web/public/interaction";
import { registry } from "@web/core/registry";

export class MoneSliders extends Interaction {
    static selector = "#mone-portfolio-root";

    start() {
        this.swipers = [];
        this._initSwipers();
        this._initLightboxes();
    }

    destroy() {
        for (const instance of this.swipers) {
            if (instance && typeof instance.destroy === "function") {
                instance.destroy(true, true);
            }
        }
        this.swipers = [];
        super.destroy();
    }

    _initSwipers() {
        const SwiperCtor = window.Swiper;
        if (!SwiperCtor) {
            return;
        }

        const portfolioEl = this.el.querySelector(".mone-portfolio-slider");
        if (portfolioEl) {
            this.swipers.push(new SwiperCtor(portfolioEl, {
                slidesPerView: 1,
                spaceBetween: 30,
                breakpoints: {
                    640: {
                        slidesPerView: 1,
                        spaceBetween: 30,
                    },
                    768: {
                        slidesPerView: 2,
                        spaceBetween: 30,
                    },
                    1024: {
                        slidesPerView: 2,
                        spaceBetween: 50,
                    },
                },
                navigation: {
                    nextEl: ".mone-swiper-portfolio-next",
                    prevEl: ".mone-swiper-portfolio-prev",
                },
            }));
        }

        const blogEl = this.el.querySelector(".mone-blog-slider");
        if (blogEl) {
            this.swipers.push(new SwiperCtor(blogEl, {
                slidesPerView: 1,
                spaceBetween: 24,
                breakpoints: {
                    640: {
                        slidesPerView: 1,
                        spaceBetween: 24,
                    },
                    768: {
                        slidesPerView: 2,
                        spaceBetween: 30,
                    },
                    1024: {
                        slidesPerView: 2,
                        spaceBetween: 50,
                    },
                },
                navigation: {
                    nextEl: ".mone-swiper-blog-next",
                    prevEl: ".mone-swiper-blog-prev",
                },
            }));
        }

        const clientsEl = this.el.querySelector(".mone-clients-slider");
        if (clientsEl) {
            this.swipers.push(new SwiperCtor(clientsEl, {
                slidesPerView: 2,
                spaceBetween: 24,
                breakpoints: {
                    640: {
                        slidesPerView: 3,
                        spaceBetween: 24,
                    },
                    768: {
                        slidesPerView: 4,
                        spaceBetween: 30,
                    },
                    1024: {
                        slidesPerView: 5,
                        spaceBetween: 50,
                    },
                },
            }));
        }

        const testimonialEl = this.el.querySelector(".mone-testimonial-slider");
        if (testimonialEl) {
            this.swipers.push(new SwiperCtor(testimonialEl, {
                slidesPerView: 1,
                spaceBetween: 40,
                pagination: {
                    el: ".mone-swiper-testimonial-pagination",
                    type: "progressbar",
                },
            }));
        }
    }

    _initLightboxes() {
        const $ = window.jQuery;
        if (!$ || !$.fn || !$.fn.magnificPopup) {
            return;
        }

        $(this.el).find(".mone-lightbox-image-box").each(function () {
            $(this).magnificPopup({
                type: "image",
                fixedContentPos: false,
                removalDelay: 200,
                closeOnContentClick: true,
                image: {
                    titleSrc: "data-image-title",
                },
            });
        });

        $(this.el).find(".mone-lightbox-media-box").each(function () {
            $(this).magnificPopup({
                type: "iframe",
                fixedContentPos: false,
                removalDelay: 200,
                preloader: false,
                iframe: {
                    patterns: {
                        youtube: {
                            index: "youtube.com/",
                            id: "v=",
                            src: "//www.youtube.com/embed/%id%?autoplay=1&rel=0",
                        },
                        vimeo: {
                            index: "vimeo.com/",
                            id: "/",
                            src: "//player.vimeo.com/video/%id%?autoplay=1",
                        },
                    },
                    srcAction: "iframe_src",
                },
            });
        });
    }
}

registry.category("public.interactions").add("portfolio_base.mone_sliders", MoneSliders);
