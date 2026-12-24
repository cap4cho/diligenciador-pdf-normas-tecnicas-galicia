/* Documentos escollidos polo usuario (nunca saen do navegador) */
'use strict';

const Docs = {
    list: [],
    byId: new Map(),
    rootName: '',   // nome do cartafol escollido (se o houbo)
};
let docSeq = 0;

function isPdfFile(file, path) {
    return /\.pdf$/i.test(path || file.name) || file.type === 'application/pdf';
}

/* entries: [{ file, path }] — path relativo con "/" */
function setDocuments(entries) {
    Docs.list.forEach(d => { if (d.url) URL.revokeObjectURL(d.url); });
    forgetPdfCaches();
    const pdfs = entries.filter(e => isPdfFile(e.file, e.path));

    // Se todo vén dun único cartafol raíz, quítase do camiño (como na versión local)
    let rootName = '';
    const firsts = new Set(pdfs.map(e => (e.path.includes('/') ? e.path.split('/')[0] : '')));
    if (pdfs.length && firsts.size === 1 && !firsts.has('')) {
        rootName = [...firsts][0];
        pdfs.forEach(e => { e.path = e.path.slice(rootName.length + 1); });
    }

    Docs.rootName = rootName;
    Docs.list = pdfs
        .sort((a, b) => a.path.localeCompare(b.path, undefined, { numeric: true }))
        .map(e => {
            const parts = e.path.split('/');
            const name = parts.pop();
            return {
                id: 'd' + (++docSeq),
                file: e.file,
                path: e.path,
                name,
                dir: parts.join('/'),
                bytes: e.file.size,
                size: '',
                orientation: '',
                pages: 0,
                status: 'pending',  // pending | ok | error
                error: '',
                selected: true,
                url: null,
            };
        });
    Docs.byId = new Map(Docs.list.map(d => [d.id, d]));
}

function findDocument(id) {
    return Docs.byId.get(id) || null;
}

function documentUrl(doc) {
    if (!doc.url) doc.url = URL.createObjectURL(doc.file);
    return doc.url;
}

function documentsFor(size, orientation) {
    return Docs.list.filter(d => d.status === 'ok' && d.size === size && d.orientation === orientation);
}

/* ----- Entrada por <input type=file> ----- */
function entriesFromInput(input) {
    return [...(input.files || [])].map(file => ({
        file,
        path: (file.webkitRelativePath || file.name).replace(/\\/g, '/'),
    }));
}

/* ----- Entrada por arrastrar e soltar (inclúe cartafoles) ----- */
async function entriesFromDrop(dataTransfer) {
    const items = [...(dataTransfer.items || [])];
    const roots = items.map(it => (it.webkitGetAsEntry ? it.webkitGetAsEntry() : null)).filter(Boolean);
    if (!roots.length) {
        return [...(dataTransfer.files || [])].map(file => ({ file, path: file.name }));
    }
    const out = [];
    const readAll = (dirEntry) => new Promise((resolve, reject) => {
        const reader = dirEntry.createReader();
        const acc = [];
        const next = () => reader.readEntries(batch => {
            if (!batch.length) { resolve(acc); return; }
            acc.push(...batch);
            next();
        }, reject);
        next();
    });
    const walk = async (entry) => {
        if (entry.isFile) {
            const file = await new Promise((resolve, reject) => entry.file(resolve, reject));
            out.push({ file, path: entry.fullPath.replace(/^\/+/, '') });
        } else if (entry.isDirectory) {
            for (const child of await readAll(entry)) await walk(child);
        }
    };
    for (const root of roots) await walk(root);
    return out;
}

/* ----- Análise: tamaño e orientación da 1ª páxina tal e como se ve ----- */
/* knownSizes: tamaños non normalizados das regras xa gardadas, para reutilizalas */
async function analyzeDocuments(onProgress, knownSizes = []) {
    const lib = await loadPdfJs();
    const total = Docs.list.length;
    const custom = [...knownSizes];
    for (let i = 0; i < total; i++) {
        const d = Docs.list[i];
        if (onProgress) onProgress(i + 1, total);
        let pdf = null;
        try {
            pdf = await lib.getDocument(documentUrl(d)).promise;
            const page = await pdf.getPage(1);
            const vp = page.getViewport({ scale: 1 }); // aplica /Rotate, igual que AutoFirma
            d.pages = pdf.numPages;
            d.size = closestASize(vp.width, vp.height);
            if (!d.size) {
                // Formato non normalizado: agrúpase cos de igual tamaño (±tolerancia)
                d.size = matchCustomSize(vp.width, vp.height, custom);
                if (!custom.includes(d.size)) custom.push(d.size);
            }
            d.orientation = orientationOf(vp.width, vp.height);
            d.status = 'ok';
        } catch (err) {
            d.status = 'error';
            d.selected = false;
            d.error = (err && err.message) || t('err.readPdf');
        } finally {
            if (pdf) pdf.destroy();
        }
    }
}
