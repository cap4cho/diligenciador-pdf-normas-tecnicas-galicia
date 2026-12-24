/* Configuración: regras de posición + texto da dilixencia.
 * Formato de texto compatible coa versión local (dilixencia.txt):
 *   SIZE ORIENTATION X Y FONT_SIZE MAX_CHARS [WIDTH HEIGHT [ROTATION]]
 *   DILIXENCIA: texto...
 */
'use strict';

const CONFIG_KEY = 'dilixenciador.config.v1';

function defaultRules() {
    const r = (size, orientation, x, y, font, maxChars, rotation) =>
        ({ size, orientation, x, y, font_size: font, max_chars: maxChars, width: 0, height: 0, rotation });
    return [
        r('A4', 'Vertical', 20, 40, 7, 60, 90),
        r('A4', 'Horizontal', 40, 20, 7, 70, 0),
        r('A3', 'Vertical', 20, 40, 8, 60, 90),
        r('A3', 'Horizontal', 40, 20, 8, 70, 0),
        r('A2', 'Horizontal', 40, 20, 8, 70, 0),
        r('A1', 'Horizontal', 40, 20, 8, 70, 0),
        r('A0', 'Horizontal', 40, 20, 8, 70, 0),
    ];
}

function normRotation(value) {
    const r = ((Math.round(Number(value ?? 90) / 90) * 90) % 360 + 360) % 360;
    return Number.isFinite(r) ? r : 90;
}

function fmtNum(value) {
    const n = Number(value) || 0;
    const s = String(Math.round(n * 100) / 100);
    return s === '-0' ? '0' : s;
}

/* Réplica de parse_config (index.php) / load_config (diligenciar_pdfs.py) */
function parseConfig(raw) {
    const rules = [];
    const seen = new Set();
    const diligenceLines = [];
    for (const line of String(raw || '').replace(/^﻿/, '').split(/\r\n|\r|\n/)) {
        const s = line.trim();
        if (!s) continue;
        if (/^DILIXENCIA:/i.test(s) || /^DILIGENCIA:/i.test(s)) {
            diligenceLines.push(s);
            continue;
        }
        const parts = s.split(/\s+/);
        let size = (parts[0] || '').toUpperCase();
        if (CUSTOM_SIZE_RE.test(size)) {
            const dims = customSizeDims(size);
            size = `${dims[0]}x${dims[1]}`;
        } else if (!isStandardSize(size)) continue;
        const orient = (parts[1] || '').charAt(0).toUpperCase() + (parts[1] || '').slice(1).toLowerCase();
        const add = (orientation, p) => {
            const key = size + '-' + orientation;
            if (seen.has(key)) return;
            seen.add(key);
            rules.push({
                size, orientation,
                x: Number(p[0]) || 0, y: Number(p[1]) || 0,
                font_size: Number(p[2]) || 8, max_chars: Math.trunc(Number(p[3]) || 35),
                width: Math.max(0, Number(p[4]) || 0), height: Math.max(0, Number(p[5]) || 0),
                rotation: p[6] !== undefined ? normRotation(p[6]) : 90,
            });
        };
        if (parts.length >= 6 && ORIENTATIONS.includes(orient)) {
            add(orient, parts.slice(2));
        } else if (parts.length >= 7) {
            // Formato antigo: SIZE label signer X Y FONT_SIZE MAX_CHARS
            ORIENTATIONS.forEach(o => add(o, [parts[3], parts[4], parts[5], parts[6]]));
        }
    }
    let diligence = diligenceLines.join(' ').trim();
    diligence = diligence.replace(/^(DILIXENCIA|DILIGENCIA):\s*/i, '');
    return { rules, diligence };
}

function serializeConfig(rules, diligence) {
    const lines = rules.map(r => [
        r.size, r.orientation, fmtNum(r.x), fmtNum(r.y), fmtNum(r.font_size),
        Math.trunc(Number(r.max_chars) || 35), fmtNum(Math.max(0, Number(r.width) || 0)),
        fmtNum(Math.max(0, Number(r.height) || 0)), normRotation(r.rotation),
    ].join(' '));
    const text = String(diligence || '').replace(/\s+/g, ' ').trim();
    return lines.join('\r\n') + '\r\n\r\nDILIXENCIA: ' + text + '\r\n';
}

function loadStoredConfig() {
    const raw = storageGet(CONFIG_KEY);
    if (raw) {
        try {
            const data = JSON.parse(raw);
            if (Array.isArray(data.rules) && typeof data.diligence === 'string') return data;
        } catch (e) { /* ignorar e usar valores por defecto */ }
    }
    return { rules: defaultRules(), diligence: t('cfg.defaultText') };
}

function storeConfig(rules, diligence) {
    return storageSet(CONFIG_KEY, JSON.stringify({ rules, diligence }));
}
