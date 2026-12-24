/* Firma con AutoFirma do usuario mediante AutoScript (WebSocket local, sen servidor) */
'use strict';

/* Escapado de valores para java.util.Properties.
 * Os caracteres non ASCII van como \uXXXX para que os acentos cheguen ben
 * calquera que sexa a codificación coa que AutoFirma lea os parámetros. */
function javaPropertiesEscape(value) {
    let out = '';
    for (const ch of String(value)) {
        const code = ch.codePointAt(0);
        if (ch === '\\') out += '\\\\';
        else if (ch === '\r') continue;
        else if (ch === '\n') out += '\\n';
        else if (ch === ':' || ch === '=') out += '\\' + ch;
        else if (code > 0x7e) {
            if (code > 0xffff) {
                const s = ch; // par subrogado
                out += '\\u' + s.charCodeAt(0).toString(16).padStart(4, '0') + '\\u' + s.charCodeAt(1).toString(16).padStart(4, '0');
            } else {
                out += '\\u' + code.toString(16).padStart(4, '0');
            }
        } else out += ch;
    }
    return out;
}

/* Réplica de build_visible_config (firmar_pdfs.py), separando con saltos de liña reais */
function buildVisibleProps(text, rule) {
    const box = signatureBox(rule, text);
    const layerText = wrapText(text, Math.max(10, Math.trunc(Number(rule.max_chars) || 35))).join(' ');
    return {
        visibleSignature: 'true',
        allowCosigningUnregisteredSignatures: 'true',
        signaturePages: 'all',
        signaturePositionOnPageLowerLeftX: String(box.x1),
        signaturePositionOnPageLowerLeftY: String(box.y1),
        signaturePositionOnPageUpperRightX: String(box.x2),
        signaturePositionOnPageUpperRightY: String(box.y2),
        signatureRotation: String(box.rotation),
        layer2Text: layerText,
        layer2FontFamily: '1',
        layer2FontSize: String(Math.round(Number(rule.font_size) || 8)),
        layer2FontColor: 'black',
        signReason: t('sign.reason'),
    };
}

function buildExtraParams(text, rule) {
    return Object.entries(buildVisibleProps(text, rule))
        .map(([k, v]) => `${k}=${javaPropertiesEscape(v)}`)
        .join('\n');
}

const Signer = {
    loaded: false,

    ensureLoaded() {
        const AS = window.AutoScript;
        if (!AS || typeof AS.sign !== 'function') throw new Error(t('sign.noAutoscript'));
        if (!this.loaded) {
            if (typeof AS.setMinimumClientVersion === 'function') AS.setMinimumClientVersion('1.8');
            // Reutiliza o certificado escollido na primeira firma para as seguintes
            AS.setStickySignatory(true);
            AS.cargarAppAfirma();
            this.loaded = true;
        }
    },

    /* Devolve o PDF firmado en base64 */
    sign(dataB64, extraParams) {
        this.ensureLoaded();
        return new Promise((resolve, reject) => {
            window.AutoScript.sign(
                dataB64, 'SHA256', 'PAdES', extraParams,
                (signatureB64) => resolve(signatureB64),
                (errorType, errorMessage, errorCode) => reject({ type: String(errorType || ''), message: String(errorMessage || errorType || 'Error'), code: errorCode })
            );
        });
    },

    isCancel(err) {
        return /AOCancelledOperationException/.test((err && err.type) || '');
    },
};
