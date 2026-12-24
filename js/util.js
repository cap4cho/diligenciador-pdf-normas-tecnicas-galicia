/* Utilidades comúns */
'use strict';

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;',
    }[char]));
}

/* Tamaños ISO A en puntos (vertical) — mesma táboa que diligenciar_pdfs.py */
const A_SIZES = {
    A0: [2384, 3370], A1: [1684, 2384], A2: [1191, 1684],
    A3: [842, 1191], A4: [595, 842],
};
const SIZE_TOLERANCE = 10; // puntos (TOLERANCE en diligenciar_pdfs.py)
const SIZES = Object.keys(A_SIZES);
const ORIENTATIONS = ['Vertical', 'Horizontal'];

/* Formatos non normalizados: tamaño "CURTOxLONGO" en puntos (p. ex. "1000x1600") */
const CUSTOM_SIZE_RE = /^(\d{2,5})x(\d{2,5})$/i;

function isStandardSize(size) {
    return Object.prototype.hasOwnProperty.call(A_SIZES, size);
}

function customSizeDims(size) {
    const m = CUSTOM_SIZE_RE.exec(String(size || ''));
    if (!m) return null;
    const a = Number(m[1]);
    const b = Number(m[2]);
    return [Math.min(a, b), Math.max(a, b)];
}

function customSizeKey(width, height) {
    const s = Math.round(Math.min(width, height));
    const l = Math.round(Math.max(width, height));
    return `${s}x${l}`;
}

/* Agrupa un tamaño non normalizado cos xa coñecidos (mesma tolerancia que os A) */
function matchCustomSize(width, height, knownSizes) {
    const s = Math.min(width, height);
    const l = Math.max(width, height);
    for (const key of knownSizes) {
        const dims = customSizeDims(key);
        if (dims && Math.abs(dims[0] - s) <= SIZE_TOLERANCE && Math.abs(dims[1] - l) <= SIZE_TOLERANCE) return key;
    }
    return customSizeKey(width, height);
}

function sizeOrder(size) {
    const i = SIZES.indexOf(size);
    if (i >= 0) return i;
    const dims = customSizeDims(size);
    return dims ? 10 + dims[0] * dims[1] / 1e8 : 99;
}

const PT_TO_MM = 25.4 / 72;

/* Etiqueta visible: "A3" ou "420 × 594 mm" (na orientación indicada) */
function sizeLabel(size, orientation) {
    if (!size || isStandardSize(size)) return size || '';
    const [w, h] = pageDims(size, orientation);
    return `${Math.round(w * PT_TO_MM)} × ${Math.round(h * PT_TO_MM)} mm`;
}

function pageDims(size, orientation) {
    const dims = customSizeDims(size) || A_SIZES[size] || A_SIZES.A4;
    const short = Math.min(dims[0], dims[1]);
    const long = Math.max(dims[0], dims[1]);
    return orientation === 'Horizontal' ? [long, short] : [short, long];
}

/* Réplica de closest_a_size / orientation (diligenciar_pdfs.py) */
function closestASize(width, height) {
    const [w, h] = [width, height].sort((a, b) => a - b);
    for (const [name, dims] of Object.entries(A_SIZES)) {
        const [aw, ah] = [...dims].sort((a, b) => a - b);
        if (Math.abs(w - aw) <= SIZE_TOLERANCE && Math.abs(h - ah) <= SIZE_TOLERANCE) return name;
    }
    return '';
}

function orientationOf(width, height) {
    return width > height ? 'Horizontal' : 'Vertical';
}

function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const s = String(reader.result || '');
            resolve(s.slice(s.indexOf(',') + 1));
        };
        reader.onerror = () => reject(reader.error || new Error('FileReader'));
        reader.readAsDataURL(file);
    });
}

function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function safeFileName(value, fallback) {
    const clean = String(value || '').replace(/[\\/:*?"<>|]+/g, '_').trim();
    return clean || fallback;
}

function storageGet(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
}

function storageSet(key, value) {
    try { localStorage.setItem(key, value); return true; } catch (e) { return false; }
}

function formatMb(bytes) {
    return (bytes / 1048576).toFixed(bytes > 104857600 ? 0 : 1);
}
