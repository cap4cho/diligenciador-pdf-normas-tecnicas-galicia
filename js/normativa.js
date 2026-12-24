/* Ligazóns á normativa oficial (Xunta de Galicia, Normas técnicas de planeamento urbanístico).
 * Hai versión en galego e en castelán; para catalán e éuscaro úsase a castelá. */
'use strict';

const NORM_BASE = 'https://territorioeurbanismo.xunta.gal';
const NORM_ES = '/sites/default/files/normas_tecnicas/es/';
const NORM_A4 = '/sites/default/files/normas_tecnicas/Act%20Anexos%20Tecnicos/20251218_Anexo4/';
const NORM_GL = '/sites/default/files/';

const NORMATIVA = {
    page: {
        gl: '/gl/normativa/normas-tecnicas-de-planeamento-urbanistico',
        es: '/es/normativa/normas-tecnicas-de-planeamiento-urbanistico',
    },
    key: [
        {
            id: 'anx9', type: 'PDF',
            gl: ['Anexo 9 · Declaración responsable', NORM_GL + 'Anx9_Dec_resp_mod2022.pdf'],
            es: ['Anexo 9 · Declaración responsable', NORM_ES + 'Anx9_Dec_resp_mod2022_es.pdf'],
        },
        {
            id: 'anx9b', type: 'PDF',
            gl: ['Anexo 9B · Declaración responsable do proceso de diligenciado', NORM_GL + 'Anx9_B_Dec_resp_mod2022.pdf'],
            es: ['Anexo 9B · Declaración responsable del proceso de diligenciado', NORM_ES + 'Anx9_B_Dec_resp_mod2022_es.pdf'],
        },
    ],
    cajetin: [
        {
            id: 'anx5', type: 'PDF',
            gl: ['Anexo 5 · Modelo de caixetín e formato A1, A2, A3 e A4', NORM_GL + 'Anx5_Formato_mod2022.pdf'],
            es: ['Anexo 5 · Modelo de cajetín y formato A1, A2, A3 y A4', NORM_ES + 'Anx5_Formato_mod2022_es.pdf'],
        },
        {
            id: 'qgis', type: 'ZIP',
            gl: ['Modelo de cartela para QGIS 3.14 (A1, A2, A3)', NORM_GL + 'Plantillas%20QGIS_A1_A2_A3.zip'],
            es: ['Modelo de cartela para QGIS 3.14 (A1, A2, A3)', NORM_GL + 'Plantillas%20QGIS_A1_A2_A3.zip'],
        },
        {
            id: 'arcgis', type: 'ZIP',
            gl: ['Modelo de cartela para ArcGIS 10.7 (A1, A2, A3)', NORM_GL + 'Plantillas%20ArcGis_A1_A2_A3.zip'],
            es: ['Modelo de cartela para ArcGIS 10.7 (A1, A2, A3)', NORM_GL + 'Plantillas%20ArcGis_A1_A2_A3.zip'],
        },
    ],
    rest: [
        {
            type: 'PDF',
            gl: ['Orde do 10 de outubro de 2019 (DOG nº 224, 25.11.2019)', NORM_GL + '2019_10_Orde_NTPG.pdf'],
            es: ['Orden del 10 de octubre de 2019 (DOG nº 224, 25.11.2019)', NORM_ES + '2019_10_Orde_NTPG_es.pdf'],
        },
        {
            type: 'PDF',
            gl: ['Orde do 8 de abril de 2022, de modificación (DOG nº 78, 25.04.2022)', NORM_GL + '2022_8_Orde_NTPG_gl.pdf'],
            es: ['Orden del 8 de abril de 2022, de modificación (DOG nº 78, 25.04.2022)', NORM_ES + '2022_8_Orde_NTPG_es.pdf'],
        },
        {
            type: 'PDF',
            gl: ['Resolución do 18 de decembro de 2025: actualización do anexo 4', NORM_A4 + 'AnuncioG0765-261225-0001_gl.pdf'],
            es: ['Resolución del 18 de diciembre de 2025: actualización del anexo 4', NORM_A4 + 'AnuncioG0765-261225-0001_es.pdf'],
        },
        {
            type: 'PDF',
            gl: ['Anexo 1 · Listaxe de abreviaturas', NORM_GL + 'Anx1_Abreviaturas_mod202.pdf'],
            es: ['Anexo 1 · Listado de abreviaturas', NORM_ES + 'Anx1_Abreviaturas_mod2022_es.pdf'],
        },
        {
            type: 'PDF',
            gl: ['Anexo 2 · Simboloxía gráfica', NORM_GL + 'Anx2_Simboloxia_mod2022.pdf'],
            es: ['Anexo 2 · Simbología gráfica', NORM_ES + 'Anx2_Simbologia_mod2022_es.pdf'],
        },
        {
            type: 'PDF',
            gl: ['Anexo 3 · Modelo de datos dos arquivos vectoriais', NORM_GL + 'Anx3_Modelo_datos_shp_mod2022.pdf'],
            es: ['Anexo 3 · Modelo de datos de los archivos vectoriales', NORM_ES + 'Anx3_Modelo_datos_shp_mod2022_es.pdf'],
        },
        {
            type: 'PDF',
            gl: ['Anexo 4 · Estrutura e codificación de arquivos e cartafoles', NORM_A4 + 'Anx4_Estrutura_carpetas_arquivos_mod2025_gl.pdf'],
            es: ['Anexo 4 · Estructura y codificación de archivos y carpetas', NORM_A4 + 'Anx4_Estrutura_carpetas_arquivos_mod2025_es.pdf'],
        },
        {
            type: 'PDF',
            gl: ['Anexo 6 · Modelo de extracto ambiental', NORM_GL + 'Anx6_Extracto%20ambiental_mod2022.pdf'],
            es: ['Anexo 6 · Modelo de extracto ambiental', NORM_ES + 'Anx6_Extracto%20ambiental_mod2022_es.pdf'],
        },
        {
            type: 'PDF',
            gl: ['Anexo 7 · Ficha de vixencia do planeamento', NORM_GL + 'Anx7_Ficha_vixencia_mod2022.pdf'],
            es: ['Anexo 7 · Ficha de vigencia del planeamiento', NORM_ES + 'Anx7_Ficha_vixencia_mod2022_es.pdf'],
        },
        {
            type: 'PDF',
            gl: ['Anexo 8 · Catálogo mínimo de obxectos xeográficos (BTG)', NORM_GL + 'Anx8_BTG_mod2022.pdf'],
            es: ['Anexo 8 · Catálogo mínimo de objetos geográficos (BTG)', NORM_ES + 'Anx8_BTG_mod2022_es.pdf'],
        },
        {
            type: 'PDF',
            gl: ['Texto refundido das NNTTPP (non normativo)', NORM_GL + 'Texto_refundido_NNTTPP_abril2022.pdf'],
            es: ['Texto refundido de las NNTTPP (no normativo)', NORM_GL + 'Texto_refundido_NNTTPP_abril2022.pdf'],
        },
        {
            type: 'PDF',
            gl: ['Preguntas frecuentes (FAQ)', NORM_GL + '202204_DA01-FAQ.pdf'],
            es: ['Preguntas frecuentes (FAQ)', NORM_GL + '202204_DA01-FAQ.pdf'],
        },
        {
            type: 'PDF',
            gl: ['Instrucións dos marcos oficiais para a distribución de follas', NORM_GL + '03_Instruc_marcos_oficiais.pdf'],
            es: ['Instrucciones de los marcos oficiales para la distribución de hojas', NORM_GL + '03_Instruc_marcos_oficiais.pdf'],
        },
    ],
};

function normLang() {
    return LANG === 'gl' ? 'gl' : 'es';
}

function normItem(item) {
    const [title, path] = item[normLang()];
    return { title, url: NORM_BASE + path, type: item.type, id: item.id || '' };
}

function normUrl(id) {
    const all = [...NORMATIVA.key, ...NORMATIVA.cajetin, ...NORMATIVA.rest];
    const item = all.find(i => i.id === id);
    return item ? normItem(item).url : NORM_BASE + NORMATIVA.page[normLang()];
}

function normLink(item, cls) {
    const it = normItem(item);
    return `<a class="${cls}" href="${escapeHtml(it.url)}" target="_blank" rel="noopener">
        <span class="norm-type">${escapeHtml(it.type)}</span>
        <span class="norm-text">${escapeHtml(it.title)}</span>
    </a>`;
}

function renderNormativa() {
    const box = document.getElementById('normativa');
    if (!box) return;
    const wasOpen = box.querySelector('details')?.open;
    const esNote = normLang() !== LANG ? ` <span class="norm-lang">${escapeHtml(t('norm.esOnly'))}</span>` : '';
    box.innerHTML = `
        <div class="norm-head">
            <span class="norm-icon" aria-hidden="true">§</span>
            <div>
                <strong>${escapeHtml(t('norm.title'))}</strong>
                <a class="norm-page" href="${escapeHtml(NORM_BASE + NORMATIVA.page[normLang()])}" target="_blank" rel="noopener">${escapeHtml(t('norm.subtitle'))} ↗</a>${esNote}
            </div>
        </div>
        <p class="norm-section">${escapeHtml(t('norm.key'))}</p>
        <div class="norm-key">${NORMATIVA.key.map(i => normLink(i, 'norm-link key')).join('')}</div>
        <p class="norm-section">${escapeHtml(t('norm.cajetin'))}</p>
        <div class="norm-list">${NORMATIVA.cajetin.map(i => normLink(i, 'norm-link')).join('')}</div>
        <details class="norm-rest"${wasOpen ? ' open' : ''}>
            <summary>${escapeHtml(t('norm.rest'))}</summary>
            <div class="norm-list">${NORMATIVA.rest.map(i => normLink(i, 'norm-link')).join('')}</div>
        </details>`;
}

document.addEventListener('langchange', renderNormativa);
