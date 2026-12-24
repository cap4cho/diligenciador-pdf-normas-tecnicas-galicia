/* Vista previa e editor visual da posición da firma.
 * Coordenadas en puntos sobre a páxina TAL E COMO SE VE (con /Rotate aplicado),
 * que é o espazo que usa AutoFirma para a firma visible.
 */
'use strict';

/* Réplica de textwrap.wrap(..., break_long_words=False) */
function wrapText(text, maxChars) {
    const clean = (text || '').replace(/\s+/g, ' ').trim();
    if (!clean) return [];
    const lines = [];
    let line = '';
    for (const w of clean.split(' ')) {
        if (line && (line + ' ' + w).length > maxChars) {
            lines.push(line);
            line = w;
        } else {
            line = line ? line + ' ' + w : w;
        }
    }
    if (line) lines.push(line);
    return lines;
}

/* Cadro da firma (réplica de build_visible_config de firmar_pdfs.py) */
function signatureBox(rule, diligenceText) {
    const font = Math.max(1, Number(rule.font_size) || 8);
    const maxCharsRaw = Number(rule.max_chars) || 35;
    const nLines = wrapText(diligenceText, Math.max(10, Math.trunc(maxCharsRaw))).length;
    const textWidth = Math.max(150, maxCharsRaw * font * 0.55);
    const textHeight = Math.max(44, (nLines + 1) * font * 1.35);
    const ruleWidth = Number(rule.width) || 0;
    const ruleHeight = Number(rule.height) || 0;
    const rotation = normRotation(rule.rotation);
    const vertical = rotation === 90 || rotation === 270;
    const x = Number(rule.x) || 0;
    const y = Number(rule.y) || 0;
    const w = ruleWidth > 0 ? ruleWidth : (vertical ? textHeight : textWidth);
    const h = ruleHeight > 0 ? ruleHeight : (vertical ? textWidth : textHeight);
    return {
        x1: Math.round(x), y1: Math.round(y), x2: Math.round(x + w), y2: Math.round(y + h),
        font, rotation, auto: !(ruleWidth > 0 && ruleHeight > 0),
    };
}

function wrapByWidth(ctx, text, maxWidth) {
    const words = (text || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
    const lines = [];
    let line = '';
    for (const w of words) {
        const test = line ? line + ' ' + w : w;
        if (line && ctx.measureText(test).width > maxWidth) {
            lines.push(line);
            line = w;
        } else {
            line = test;
        }
    }
    if (line) lines.push(line);
    return lines;
}

const SIG_FONT = 'Helvetica, Arial, sans-serif';
const SIG_MIN = 10;
const HANDLE_PX = 9;

function diligenceText() {
    return document.getElementById('diligence-text').value;
}

/* ---------- pdf.js ---------- */
const PDFJS_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
const PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
let pdfjsPromise = null;

function loadPdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (!pdfjsPromise) {
        pdfjsPromise = new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = PDFJS_URL;
            s.onload = () => {
                window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
                resolve(window.pdfjsLib);
            };
            s.onerror = () => { pdfjsPromise = null; reject(new Error(t('err.pdfjs'))); };
            document.head.appendChild(s);
        });
    }
    return pdfjsPromise;
}

const pdfDocCache = new Map();
const pdfBgCache = new Map();
const PDF_DOC_CACHE_MAX = 4;
const PDF_PAGE_CACHE_MAX = 16;

function trimCache(map, max, onEvict) {
    while (map.size > max) {
        const [key, value] = map.entries().next().value;
        map.delete(key);
        if (onEvict) onEvict(value);
    }
}

function getPdfDoc(url) {
    if (pdfDocCache.has(url)) {
        const p = pdfDocCache.get(url);
        pdfDocCache.delete(url);
        pdfDocCache.set(url, p);
        return p;
    }
    const p = loadPdfJs().then(lib => lib.getDocument(url).promise);
    p.catch(() => pdfDocCache.delete(url));
    pdfDocCache.set(url, p);
    trimCache(pdfDocCache, PDF_DOC_CACHE_MAX, old => old.then(d => d.destroy()).catch(() => {}));
    return p;
}

function getPdfBackground(url, pageNum = 1) {
    const key = url + '#' + pageNum;
    if (!pdfBgCache.has(key)) {
        const p = (async () => {
            const doc = await getPdfDoc(url);
            const n = Math.min(Math.max(1, pageNum), doc.numPages);
            const page = await doc.getPage(n);
            const base = page.getViewport({ scale: 1 }); // con /Rotate aplicado
            const scale = Math.min(2, 1800 / Math.max(base.width, base.height));
            const vp = page.getViewport({ scale });
            const c = document.createElement('canvas');
            c.width = Math.round(vp.width);
            c.height = Math.round(vp.height);
            await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
            page.cleanup();
            return { image: c, w: base.width, h: base.height, page: n, numPages: doc.numPages };
        })();
        p.catch(() => pdfBgCache.delete(key));
        pdfBgCache.set(key, p);
        trimCache(pdfBgCache, PDF_PAGE_CACHE_MAX);
    }
    return pdfBgCache.get(key);
}

function forgetPdfCaches() {
    pdfBgCache.clear();
    pdfDocCache.forEach(p => p.then(d => d.destroy()).catch(() => {}));
    pdfDocCache.clear();
}

/* ---------- Navegación entre documentos e páxinas ---------- */
const NAV_HTML = `
    <span class="nav-group">
        <button type="button" class="secondary mini" data-nav="doc-prev" data-i18n-title="nav.docPrev">◀</button>
        <span class="nav-label nav-doc"></span>
        <button type="button" class="secondary mini" data-nav="doc-next" data-i18n-title="nav.docNext">▶</button>
    </span>
    <span class="nav-group">
        <button type="button" class="secondary mini" data-nav="page-prev" data-i18n-title="nav.pagePrev">◀</button>
        <span class="nav-label nav-page"></span>
        <button type="button" class="secondary mini" data-nav="page-next" data-i18n-title="nav.pageNext">▶</button>
    </span>
    <span class="nav-name"></span>`;

function bindNav(root, getCtl) {
    root.innerHTML = NAV_HTML;
    applyI18n(root);
    root.addEventListener('click', (e) => {
        const b = e.target.closest('[data-nav]');
        const ctl = getCtl();
        if (b && ctl && !b.disabled) ctl.navigate(b.dataset.nav);
    });
}

function updateNav(root, ctl) {
    if (!root || !ctl) return;
    const docs = ctl.docList();
    const i = docs.indexOf(ctl.currentDoc());
    const q = sel => root.querySelector(sel);
    q('.nav-doc').textContent = docs.length ? t('nav.doc', { i: i >= 0 ? i + 1 : '–', n: docs.length }) : t('nav.noDocs');
    q('[data-nav="doc-prev"]').disabled = i <= 0;
    q('[data-nav="doc-next"]').disabled = !docs.length || i >= docs.length - 1;
    const total = ctl.bg ? ctl.bg.numPages : 0;
    q('.nav-page').textContent = total ? t('nav.page', { i: ctl.bgPage, n: total }) : t('nav.pageNone');
    q('[data-nav="page-prev"]').disabled = !total || ctl.bgPage <= 1;
    q('[data-nav="page-next"]').disabled = !total || ctl.bgPage >= total;
    const name = ctl.currentDocName();
    q('.nav-name').textContent = name;
    q('.nav-name').title = name;
}

/* ---------- Editor visual (arrastrar / redimensionar) ---------- */
function createSigEditor(canvas, infoEl, fit) {
    const ed = { target: null, view: null, drag: null };
    const ctx = canvas.getContext('2d');

    ed.draw = () => {
        const tg = ed.target;
        if (!tg) return;
        const [pw, ph] = tg.pageSize();
        const { maxW, maxH } = fit();
        if (maxW <= 0) return;
        const scale = Math.min(maxW / pw, maxH / ph);
        const cw = Math.max(1, Math.floor(pw * scale));
        const ch = Math.max(1, Math.floor(ph * scale));
        const dpr = window.devicePixelRatio || 1;
        if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
            canvas.width = Math.round(cw * dpr);
            canvas.height = Math.round(ch * dpr);
        }
        canvas.style.width = cw + 'px';
        canvas.style.height = ch + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ed.view = { scale, cw, ch, pw, ph };

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, cw, ch);
        if (tg.bg) ctx.drawImage(tg.bg.image, 0, 0, cw, ch);

        const text = diligenceText();
        const box = signatureBox(tg.state, text);
        const bx = box.x1 * scale;
        const bw = (box.x2 - box.x1) * scale;
        const bh = (box.y2 - box.y1) * scale;
        const by = ch - box.y2 * scale;

        const fontPx = box.font * scale;
        const pad = 2 * scale;
        const vertical = box.rotation === 90 || box.rotation === 270;
        const lineLen = vertical ? bh : bw;
        const stackLen = vertical ? bw : bh;
        ctx.save();
        ctx.font = `${fontPx}px ${SIG_FONT}`;
        const lines = wrapByWidth(ctx, text, Math.max(1, lineLen - 2 * pad));
        const lh = fontPx * 1.2;
        const overflow = lines.length * lh > stackLen - pad + 0.5 || bx < -0.5 || by < -0.5 || bx + bw > cw + 0.5 || by + bh > ch + 0.5;

        ctx.fillStyle = 'rgba(255,255,255,0.78)';
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = overflow ? 'rgba(159,29,29,0.14)' : 'rgba(18,107,91,0.12)';
        ctx.fillRect(bx, by, bw, bh);
        ctx.beginPath();
        ctx.rect(bx, by, bw, bh);
        ctx.clip();
        const origin = { 0: [bx, by], 90: [bx, by + bh], 180: [bx + bw, by + bh], 270: [bx + bw, by] }[box.rotation];
        ctx.translate(origin[0], origin[1]);
        ctx.rotate(-box.rotation * Math.PI / 180);
        ctx.fillStyle = '#0d1b2a';
        ctx.textBaseline = 'top';
        if (fontPx >= 2.5) {
            lines.forEach((ln, i) => ctx.fillText(ln, pad, pad + i * lh));
        } else {
            lines.forEach((ln, i) => ctx.fillRect(pad, pad + i * lh, Math.min(lineLen - 2 * pad, ctx.measureText(ln).width), Math.max(0.5, fontPx * 0.6)));
        }
        ctx.restore();

        ctx.strokeStyle = overflow ? '#9f1d1d' : '#126b5b';
        ctx.lineWidth = 1.5;
        ctx.setLineDash(box.auto ? [4, 3] : []);
        ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
        ctx.setLineDash([]);
        ctx.fillStyle = '#ffffff';
        ctx.lineWidth = 1;
        for (const [hx, hy] of [[bx, by], [bx + bw, by], [bx, by + bh], [bx + bw, by + bh]]) {
            ctx.fillRect(hx - HANDLE_PX / 2, hy - HANDLE_PX / 2, HANDLE_PX, HANDLE_PX);
            ctx.strokeRect(hx - HANDLE_PX / 2 + 0.5, hy - HANDLE_PX / 2 + 0.5, HANDLE_PX - 1, HANDLE_PX - 1);
        }

        if (infoEl) {
            const dims = `${box.x2 - box.x1}×${box.y2 - box.y1} pt${box.auto ? ' (auto)' : ''}`;
            const warn = overflow ? ` <span class="preview-warn">· ${escapeHtml(t('prev.overflow'))}</span>` : '';
            const bgOrient = tg.bg ? orientationOf(tg.bg.w, tg.bg.h) : '';
            const orientWarn = bgOrient && bgOrient !== tg.state.orientation
                ? ` <span class="preview-warn">· ${escapeHtml(t('prev.orientWarn', { page: t('orient.' + bgOrient), rule: t('orient.' + tg.state.orientation) }))}</span>` : '';
            const bgNote = orientWarn + (tg.bgError
                ? ` <span class="preview-warn">· ${escapeHtml(tg.bgError)}</span>`
                : (tg.bgLoading ? ` · ${escapeHtml(t('prev.loading'))}` : ''));
            infoEl.innerHTML = `X <b>${box.x1}</b> · Y <b>${box.y1}</b> · ${dims} · ${escapeHtml(t('prev.rotation'))} <b>${box.rotation}°</b>${warn}${bgNote}`;
        }
    };

    const toPage = (e) => {
        const r = canvas.getBoundingClientRect();
        const v = ed.view;
        const sx = (e.clientX - r.left) * (v.cw / r.width);
        const sy = (e.clientY - r.top) * (v.ch / r.height);
        return { x: sx / v.scale, y: (v.ch - sy) / v.scale };
    };

    const hitTest = (p) => {
        const b = signatureBox(ed.target.state, diligenceText());
        const tol = (HANDLE_PX / 2 + 3) / ed.view.scale;
        const near = (a, c) => Math.abs(a - c) <= tol;
        const corners = { sw: [b.x1, b.y1], se: [b.x2, b.y1], nw: [b.x1, b.y2], ne: [b.x2, b.y2] };
        for (const [k, [cx, cy]] of Object.entries(corners)) {
            if (near(p.x, cx) && near(p.y, cy)) return { mode: k, box: b };
        }
        if (p.x >= b.x1 && p.x <= b.x2 && p.y >= b.y1 && p.y <= b.y2) return { mode: 'move', box: b };
        return { mode: null, box: b };
    };

    const CURSORS = { move: 'move', nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize' };
    const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));

    canvas.addEventListener('pointerdown', (e) => {
        if (!ed.target || !ed.view || e.button !== 0) return;
        const p = toPage(e);
        const hit = hitTest(p);
        if (!hit.mode) return;
        e.preventDefault();
        canvas.focus({ preventScroll: true });
        canvas.setPointerCapture(e.pointerId);
        ed.drag = { mode: hit.mode, start: p, orig: hit.box };
        canvas.style.cursor = hit.mode === 'move' ? 'grabbing' : CURSORS[hit.mode];
    });

    canvas.addEventListener('pointermove', (e) => {
        if (!ed.target || !ed.view) return;
        const p = toPage(e);
        if (!ed.drag) {
            canvas.style.cursor = CURSORS[hitTest(p).mode] || 'default';
            return;
        }
        const { mode, start, orig } = ed.drag;
        const { pw, ph } = ed.view;
        const dx = p.x - start.x;
        const dy = p.y - start.y;
        if (mode === 'move') {
            const w = orig.x2 - orig.x1;
            const h = orig.y2 - orig.y1;
            ed.target.set({
                x: Math.round(clamp(orig.x1 + dx, 0, pw - w)),
                y: Math.round(clamp(orig.y1 + dy, 0, ph - h)),
            });
            return;
        }
        let { x1, y1, x2, y2 } = orig;
        if (mode.includes('w')) x1 = clamp(orig.x1 + dx, 0, x2 - SIG_MIN);
        if (mode.includes('e')) x2 = clamp(orig.x2 + dx, x1 + SIG_MIN, pw);
        if (mode.includes('s')) y1 = clamp(orig.y1 + dy, 0, y2 - SIG_MIN);
        if (mode.includes('n')) y2 = clamp(orig.y2 + dy, y1 + SIG_MIN, ph);
        x1 = Math.round(x1); y1 = Math.round(y1);
        ed.target.set({ x: x1, y: y1, width: Math.round(x2) - x1, height: Math.round(y2) - y1 });
    });

    const endDrag = (e) => {
        if (!ed.drag) return;
        ed.drag = null;
        if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
        canvas.style.cursor = 'move';
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    canvas.addEventListener('keydown', (e) => {
        if (ed.target && (e.key === 'PageDown' || e.key === 'PageUp')) {
            e.preventDefault();
            ed.target.navigate(e.key === 'PageDown' ? 'page-next' : 'page-prev');
            return;
        }
        const map = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
        if (!ed.target || !map[e.key]) return;
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const b = signatureBox(ed.target.state, diligenceText());
        const [pw, ph] = ed.target.pageSize();
        ed.target.set({
            x: Math.round(clamp(b.x1 + map[e.key][0] * step, 0, pw - (b.x2 - b.x1))),
            y: Math.round(clamp(b.y1 + map[e.key][1] * step, 0, ph - (b.y2 - b.y1))),
        });
    });

    return ed;
}

/* ---------- Ventá ampliada ---------- */
const sigModal = document.getElementById('sig-modal');
const sigModalBody = sigModal.querySelector('.sig-modal-body');
const sigModalEditor = createSigEditor(
    sigModal.querySelector('canvas'),
    document.getElementById('sig-modal-info'),
    () => ({ maxW: sigModalBody.clientWidth - 24, maxH: sigModalBody.clientHeight - 24 })
);
const sigModalNav = document.getElementById('sig-modal-nav');
bindNav(sigModalNav, () => sigModalEditor.target);

function ruleTitle(state) {
    return `${sizeLabel(state.size, state.orientation)} · ${t('orient.' + state.orientation)}`;
}

function sigModalTitle(ctl) {
    return ruleTitle(ctl.state);
}

function openSigModal(ctl) {
    sigModalEditor.target = ctl;
    document.getElementById('sig-modal-title').textContent = sigModalTitle(ctl);
    sigModal.hidden = false;
    document.body.style.overflow = 'hidden';
    ctl.ensureBackground();
    updateNav(sigModalNav, ctl);
    sigModalEditor.draw();
    sigModal.querySelector('canvas').focus({ preventScroll: true });
}
function closeSigModal() {
    sigModal.hidden = true;
    document.body.style.overflow = '';
    sigModalEditor.target = null;
}
document.getElementById('sig-modal-close').addEventListener('click', closeSigModal);
sigModal.addEventListener('pointerdown', (e) => { if (e.target === sigModal) closeSigModal(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !sigModal.hidden) closeSigModal(); });

/* ---------- Tarxetas de regras ---------- */
const rulesContainer = document.getElementById('rules-container');
const ruleControllers = new Set();

/* Ordenación estable: A0..A4, Vertical antes que Horizontal */
function ruleSortKey(r) {
    return sizeOrder(r.size) * 2 + ORIENTATIONS.indexOf(r.orientation);
}

function addRuleCard(rule, { onChange, manual = false } = {}) {
    const card = document.createElement('div');
    card.className = 'rule-card';
    card.innerHTML = `
        <div class="rule-card-head">
            <strong class="rule-title"></strong>
            <span class="rule-badge" hidden></span>
            <button type="button" class="rule-remove" data-i18n="rule.remove"></button>
        </div>
        <p class="rule-warn" data-i18n="rule.nonStandard" hidden></p>
        <div class="rule-grid">
            <div><label>X</label><input type="number" step="any" data-k="x" value="${escapeHtml(rule.x)}"></div>
            <div><label>Y</label><input type="number" step="any" data-k="y" value="${escapeHtml(rule.y)}"></div>
            <div><label data-i18n="rule.font"></label><input type="number" step="any" min="1" data-k="font_size" value="${escapeHtml(rule.font_size)}"></div>
            <div><label data-i18n="rule.maxChars"></label><input type="number" step="1" min="10" data-k="max_chars" value="${escapeHtml(rule.max_chars)}"></div>
            <div><label data-i18n="rule.width"></label><input type="number" step="any" min="0" data-k="width" value="${escapeHtml(rule.width ?? 0)}"></div>
            <div><label data-i18n="rule.height"></label><input type="number" step="any" min="0" data-k="height" value="${escapeHtml(rule.height ?? 0)}"></div>
            <div><label data-i18n="rule.rotation"></label><select data-k="rotation">
                ${[0, 90, 180, 270].map(r => `<option value="${r}"${normRotation(rule.rotation) === r ? ' selected' : ''}>${r}°</option>`).join('')}
            </select></div>
            <div class="hint" data-i18n="rule.hint"></div>
        </div>
        <details class="preview-toggle">
            <summary data-i18n="prev.summary"></summary>
            <div class="preview-tools">
                <select class="bg-select"></select>
                <input type="file" class="bg-file" accept="application/pdf,.pdf" hidden>
                <button type="button" class="secondary mini rotate" data-i18n="prev.rotate" data-i18n-title="prev.rotateTitle"></button>
                <button type="button" class="secondary mini auto-size" data-i18n="prev.auto" data-i18n-title="prev.autoTitle"></button>
                <button type="button" class="secondary mini expand" data-i18n="prev.expand"></button>
            </div>
            <div class="preview-nav card-nav"></div>
            <div class="preview-wrap"><canvas tabindex="0" data-i18n-aria="prev.canvasLabel"></canvas></div>
            <div class="preview-info"></div>
            <div class="preview-hint" data-i18n="prev.hint"></div>
        </details>
        <div class="rule-confirm-row" hidden>
            <button type="button" class="rule-confirm" data-i18n-title="rule.confirmTitle"></button>
        </div>
    `;
    applyI18n(card);
    const details = card.querySelector('details');
    const wrap = card.querySelector('.preview-wrap');
    const bgSelect = card.querySelector('.bg-select');
    const bgFile = card.querySelector('.bg-file');
    const cardNav = card.querySelector('.card-nav');
    const titleEl = card.querySelector('.rule-title');
    const badgeEl = card.querySelector('.rule-badge');
    const inputs = {};
    card.querySelectorAll('[data-k]').forEach(inp => { inputs[inp.dataset.k] = inp; });

    const changed = () => { if (onChange) onChange(); };

    const ctl = {
        card,
        manual,
        confirmed: false,
        state: {
            size: rule.size, orientation: rule.orientation,
            x: rule.x, y: rule.y, font_size: rule.font_size, max_chars: rule.max_chars,
            width: rule.width ?? 0, height: rule.height ?? 0,
            rotation: normRotation(rule.rotation),
        },
        bg: null, bgKey: '', bgPage: 1, bgLoading: false, bgError: '', localUrl: '', bgUserChose: false,
        toRule() {
            const s = this.state;
            return {
                size: s.size, orientation: s.orientation,
                x: Number(s.x) || 0, y: Number(s.y) || 0,
                font_size: Number(s.font_size) || 8, max_chars: Math.trunc(Number(s.max_chars) || 35),
                width: Math.max(0, Number(s.width) || 0), height: Math.max(0, Number(s.height) || 0),
                rotation: normRotation(s.rotation),
            };
        },
        pageSize() {
            return this.bg ? [this.bg.w, this.bg.h] : pageDims(this.state.size, this.state.orientation);
        },
        set(patch) {
            for (const [k, v] of Object.entries(patch)) {
                this.state[k] = String(v);
                if (inputs[k]) inputs[k].value = String(v);
            }
            this.redraw();
            changed();
        },
        retitle() {
            titleEl.textContent = ruleTitle(this.state);
            card.querySelector('.rule-warn').hidden = isStandardSize(this.state.size);
            card.classList.toggle('non-standard', !isStandardSize(this.state.size));
            if (sigModalEditor.target === this) document.getElementById('sig-modal-title').textContent = sigModalTitle(this);
        },
        redraw() {
            inline.draw();
            updateNav(cardNav, this);
            if (sigModalEditor.target === this) {
                sigModalEditor.draw();
                updateNav(sigModalNav, this);
            }
        },
        docList() {
            return [...bgSelect.options].map(o => o.value).filter(v => v && (v !== '__file' || this.localUrl));
        },
        currentDoc() {
            return bgSelect.value;
        },
        currentDocName() {
            const opt = bgSelect.selectedOptions[0];
            if (!opt || !opt.value) return '';
            if (opt.value === '__file') return t('prev.localLoaded');
            const doc = findDocument(opt.value);
            return doc ? doc.path : '';
        },
        currentUrl() {
            const v = bgSelect.value;
            if (!v) return '';
            if (v === '__file') return this.localUrl;
            const doc = findDocument(v);
            return doc ? documentUrl(doc) : '';
        },
        navigate(action) {
            if (action === 'doc-prev' || action === 'doc-next') {
                const docs = this.docList();
                if (!docs.length) return;
                const i = docs.indexOf(bgSelect.value);
                const j = action === 'doc-next' ? (i < 0 ? 0 : i + 1) : i - 1;
                if (j < 0 || j >= docs.length) return;
                bgSelect.value = docs[j];
                this.bgUserChose = true;
                this.bgPage = 1;
            } else {
                const total = this.bg ? this.bg.numPages : 1;
                const next = this.bgPage + (action === 'page-next' ? 1 : -1);
                if (next < 1 || next > total) return;
                this.bgPage = next;
            }
            this.ensureBackground();
        },
        async ensureBackground() {
            const url = this.currentUrl();
            const key = url ? url + '#' + this.bgPage : '';
            if (key === this.bgKey && (this.bg || this.bgLoading || !url)) { this.redraw(); return; }
            this.bgKey = key;
            this.bgError = '';
            if (!url) { this.bg = null; this.bgLoading = false; this.redraw(); return; }
            this.bgLoading = true;
            this.redraw();
            try {
                const bg = await getPdfBackground(url, this.bgPage);
                if (this.bgKey === key) { this.bg = bg; this.bgPage = bg.page; }
            } catch (err) {
                if (this.bgKey === key) { this.bg = null; this.bgError = (err && err.message) || t('err.readPdf'); }
            } finally {
                if (this.bgKey === key) this.bgLoading = false;
                this.redraw();
            }
        },
        refreshBgOptions() {
            const prev = bgSelect.value;
            const docs = documentsFor(this.state.size, this.state.orientation);
            let html = `<option value="">${escapeHtml(t('prev.blank'))}</option>`;
            docs.forEach(d => {
                html += `<option value="${escapeHtml(d.id)}">${escapeHtml(t('prev.bgPrefix') + d.name)}</option>`;
            });
            html += `<option value="__file">${escapeHtml(this.localUrl ? t('prev.localLoaded') : t('prev.loadLocal'))}</option>`;
            bgSelect.innerHTML = html;
            const values = [...bgSelect.options].map(o => o.value);
            if ((prev || this.bgUserChose) && values.includes(prev) && (prev !== '__file' || this.localUrl)) bgSelect.value = prev;
            else bgSelect.value = docs.length ? values[1] : '';
            if (bgSelect.value !== prev) this.bgPage = 1;
            if (details.open) this.ensureBackground();
            else updateNav(cardNav, this);
        },
        setConfirmed(on) {
            this.confirmed = !!on;
            card.classList.toggle('confirmed', this.confirmed);
            const b = card.querySelector('.rule-confirm');
            b.textContent = this.confirmed ? t('rule.confirmed') : t('rule.confirm');
            b.setAttribute('aria-pressed', String(this.confirmed));
        },
        setCount(n) {
            badgeEl.hidden = !n;
            card.querySelector('.rule-confirm-row').hidden = !n;
            badgeEl.textContent = String(n);
            badgeEl.title = t('rule.badgeTitle', { n });
        },
        dispose() {
            if (sigModalEditor.target === this) closeSigModal();
            if (this.localUrl) URL.revokeObjectURL(this.localUrl);
            ruleControllers.delete(this);
            card.remove();
            updateRuleVisibility();
        },
    };

    const inline = createSigEditor(card.querySelector('canvas'), card.querySelector('.preview-info'), () => ({
        maxW: wrap.clientWidth - 20,
        maxH: 520,
    }));
    inline.target = ctl;
    bindNav(cardNav, () => ctl);
    ctl.retitle();
    ctl.setConfirmed(false);

    Object.values(inputs).forEach(inp => {
        inp.addEventListener('input', () => {
            ctl.state[inp.dataset.k] = inp.value;
            ctl.redraw();
            changed();
        });
    });
    details.addEventListener('toggle', () => {
        if (details.open) { ctl.ensureBackground(); inline.draw(); }
    });
    bgSelect.addEventListener('change', () => {
        ctl.bgUserChose = true;
        ctl.bgPage = 1;
        if (bgSelect.value === '__file' && !ctl.localUrl) {
            bgFile.click();
            return;
        }
        ctl.ensureBackground();
    });
    bgFile.addEventListener('change', () => {
        const f = bgFile.files && bgFile.files[0];
        if (!f) { ctl.refreshBgOptions(); return; }
        if (ctl.localUrl) URL.revokeObjectURL(ctl.localUrl);
        ctl.localUrl = URL.createObjectURL(f);
        bgFile.value = '';
        ctl.refreshBgOptions();
        bgSelect.value = '__file';
        ctl.ensureBackground();
    });
    card.querySelector('.auto-size').addEventListener('click', () => ctl.set({ width: 0, height: 0 }));
    card.querySelector('.rotate').addEventListener('click', () => {
        const next = (normRotation(ctl.state.rotation) + 90) % 360;
        const w = Number(ctl.state.width) || 0;
        const h = Number(ctl.state.height) || 0;
        ctl.set(w > 0 && h > 0 ? { rotation: next, width: h, height: w } : { rotation: next });
    });
    card.querySelector('.expand').addEventListener('click', () => openSigModal(ctl));
    card.querySelector('.rule-confirm').addEventListener('click', () => {
        ctl.setConfirmed(!ctl.confirmed);
        if (ctl.confirmed) card.querySelector('details').open = false;
        document.dispatchEvent(new CustomEvent('rulesreviewed'));
    });
    card.querySelector('.rule-remove').addEventListener('click', () => {
        ctl.dispose();
        changed();
    });

    ruleControllers.add(ctl);
    // Inserir en orde
    const after = [...rulesContainer.children].find(el => {
        const other = [...ruleControllers].find(c => c.card === el);
        return other && ruleSortKey(other.state) > ruleSortKey(ctl.state);
    });
    rulesContainer.insertBefore(card, after || null);
    ctl.refreshBgOptions();
    inline.draw();
    updateRuleVisibility();
    return ctl;
}

function renderRules(rules, opts) {
    [...ruleControllers].forEach(ctl => ctl.dispose());
    [...rules].sort((a, b) => ruleSortKey(a) - ruleSortKey(b)).forEach(r => addRuleCard(r, opts));
}

function collectRules() {
    return [...ruleControllers].map(ctl => ctl.toRule()).sort((a, b) => ruleSortKey(a) - ruleSortKey(b));
}

function findRule(size, orientation) {
    const ctl = [...ruleControllers].find(c => c.state.size === size && c.state.orientation === orientation);
    return ctl ? ctl.toRule() : null;
}

function redrawAllRules() {
    ruleControllers.forEach(ctl => ctl.redraw());
}

function refreshAllRuleBackgrounds() {
    ruleControllers.forEach(ctl => ctl.refreshBgOptions());
    updateRuleVisibility();
}

/* Cando hai documentos analizados, só se amosan as regras dos formatos detectados.
 * O círculo vermello indica cantos documentos usan cada regra. */
let showAllRules = false;
const rulesHiddenNote = document.getElementById('rules-hidden-note');

function updateRuleVisibility() {
    const hasDocs = Docs.list.some(d => d.status === 'ok');
    let hidden = 0;
    ruleControllers.forEach(ctl => {
        const n = hasDocs ? documentsFor(ctl.state.size, ctl.state.orientation).length : 0;
        ctl.setCount(n);
        const hide = hasDocs && !n && !ctl.manual && !showAllRules;
        ctl.card.hidden = hide;
        if (hasDocs && !n && !ctl.manual) hidden++;
    });
    if (!rulesHiddenNote) return;
    rulesHiddenNote.hidden = !hidden;
    rulesHiddenNote.innerHTML = hidden
        ? `${escapeHtml(t(showAllRules ? 'cfg.unusedShown' : 'cfg.hiddenRules', { n: hidden }))} <button type="button" class="link-button">${escapeHtml(t(showAllRules ? 'cfg.hideUnused' : 'cfg.showAll'))}</button>`
        : '';
}

if (rulesHiddenNote) {
    rulesHiddenNote.addEventListener('click', (e) => {
        if (!e.target.closest('button')) return;
        showAllRules = !showAllRules;
        updateRuleVisibility();
    });
}

window.addEventListener('resize', () => {
    clearTimeout(window.__sigResizeT);
    window.__sigResizeT = setTimeout(redrawAllRules, 100);
});

document.addEventListener('langchange', () => {
    ruleControllers.forEach(ctl => { ctl.retitle(); ctl.setConfirmed(ctl.confirmed); ctl.refreshBgOptions(); ctl.redraw(); });
    updateRuleVisibility();
});
