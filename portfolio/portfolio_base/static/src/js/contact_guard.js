(function (root) {
    'use strict';

    var K = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
        0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
        0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
        0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
        0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
        0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ];

    function sha256Hex(str) {
        var bytes = unescape(encodeURIComponent(str));
        var len = bytes.length;
        var words = [];
        var w = new Array(64);
        var H = [
            0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
            0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
        ];
        var i;
        for (i = 0; i < len; i++) {
            words[i >> 2] |= bytes.charCodeAt(i) << (24 - (i % 4) * 8);
        }
        words[len >> 2] |= 0x80 << (24 - (len % 4) * 8);
        words[(((len + 8) >> 6) << 4) + 15] = len * 8;

        for (i = 0; i < words.length; i += 16) {
            var a = H[0], b = H[1], c = H[2], d = H[3];
            var e = H[4], f = H[5], g = H[6], h = H[7];
            for (var j = 0; j < 64; j++) {
                if (j < 16) {
                    w[j] = words[i + j] | 0;
                } else {
                    var x0 = w[j - 15];
                    var x1 = w[j - 2];
                    var s0 = ((x0 >>> 7) | (x0 << 25)) ^ ((x0 >>> 18) | (x0 << 14)) ^ (x0 >>> 3);
                    var s1 = ((x1 >>> 17) | (x1 << 15)) ^ ((x1 >>> 19) | (x1 << 13)) ^ (x1 >>> 10);
                    w[j] = (w[j - 16] + s0 + w[j - 7] + s1) | 0;
                }
                var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
                var ch = (e & f) ^ ((~e) & g);
                var t1 = (h + S1 + ch + K[j] + w[j]) | 0;
                var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
                var maj = (a & b) ^ (a & c) ^ (b & c);
                var t2 = (S0 + maj) | 0;
                h = g; g = f; f = e; e = (d + t1) | 0;
                d = c; c = b; b = a; a = (t1 + t2) | 0;
            }
            H[0] = (H[0] + a) | 0;
            H[1] = (H[1] + b) | 0;
            H[2] = (H[2] + c) | 0;
            H[3] = (H[3] + d) | 0;
            H[4] = (H[4] + e) | 0;
            H[5] = (H[5] + f) | 0;
            H[6] = (H[6] + g) | 0;
            H[7] = (H[7] + h) | 0;
        }
        return H.map(function (v) {
            return ('00000000' + (v >>> 0).toString(16)).slice(-8);
        }).join('');
    }

    function ensureInput(form, name) {
        var el = form.querySelector('input[name="' + name + '"]');
        if (!el) {
            el = document.createElement('input');
            el.type = 'hidden';
            el.name = name;
            form.appendChild(el);
        }
        return el;
    }

    function setTokenValues(form, guard, csrf) {
        if (guard) {
            var g = ensureInput(form, 'contact_guard');
            g.value = guard;
            g.defaultValue = guard;
            if (form._abGuard) {
                form._abGuard.tokenT0 = Date.now();
            }
        }
        if (csrf) {
            var c = ensureInput(form, 'csrf_token');
            c.value = csrf;
            c.defaultValue = csrf;
        }
    }

    function refreshToken(form) {
        var state = attach(form);
        if (state.refreshPromise) {
            return state.refreshPromise;
        }
        state.refreshPromise = fetch('/contact/token', {
            method: 'GET',
            credentials: 'same-origin',
            cache: 'no-store',
        })
            .then(function (r) { return r.json(); })
            .then(function (data) {
                if (data && data.guard) {
                    setTokenValues(form, data.guard, data.csrf_token);
                }
                return data;
            })
            .catch(function () { return null; })
            .finally(function () { state.refreshPromise = null; });
        return state.refreshPromise;
    }

    function attach(form) {
        if (form._abGuard) {
            return form._abGuard;
        }
        var state = {
            tokenT0: Date.now(),
            interacted: false,
            refreshPromise: null,
        };
        form._abGuard = state;

        function markActive() {
            state.interacted = true;
            var g = form.querySelector('input[name="contact_guard"]');
            if (!g || !g.value || Date.now() - state.tokenT0 > 2700000) {
                refreshToken(form);
            }
        }

        ['focusin', 'pointerdown', 'keydown', 'input', 'change'].forEach(function (evt) {
            form.addEventListener(evt, markActive, { passive: true });
        });
        return state;
    }

    function solvePow(nonce) {
        var counter = 0;
        while (counter <= 500000) {
            if (sha256Hex(nonce + ':' + counter).slice(0, 3) === '000') {
                return counter;
            }
            counter++;
        }
        return counter;
    }

    function prepare(form, callback) {
        var state = attach(form);
        var gInput = ensureInput(form, 'contact_guard');
        var waitRefresh = (!gInput.value || Date.now() - state.tokenT0 > 5400000)
            ? refreshToken(form)
            : Promise.resolve();

        waitRefresh.then(function () {
            var guard = (form.querySelector('input[name="contact_guard"]') || {}).value || '';
            var parts = guard.split(':');
            var nonce = parts.length === 3 ? parts[1] : '';
            var elapsed = Date.now() - state.tokenT0;
            var remaining = Math.max(0, 3150 - elapsed);

            setTimeout(function () {
                var dwell = Math.max(2500, Date.now() - state.tokenT0);
                var counter = nonce ? solvePow(nonce) : 0;
                var proof = ensureInput(form, 'client_proof');
                proof.value = counter + ':' + dwell;
                callback();
            }, remaining);
        });
    }

    function applyResponse(form, payload) {
        if (!payload) {
            return;
        }
        setTokenValues(form, payload.next_guard, payload.csrf_token);
    }

    root.PortfolioContactGuard = {
        attach: attach,
        prepare: prepare,
        refreshToken: refreshToken,
        applyResponse: applyResponse,
    };
}(window));
