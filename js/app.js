/* Interface: selección, análise, configuración, firma e ZIP */
'use strict';

const $ = (id) => document.getElementById(id);
const BIG_SELECTION = 500 * 1048576; // aviso a partir de 500 MB

const ui = {
    langSelect: $('lang-select'),
    dropzone: $('dropzone'),
    folderInput: $('folder-input'),
    filesInput: $('files-input'),
    filesStatus: $('files-status'),
    filesWarning: $('files-warning'),
    analysisPanel: $('analysis-panel'),
    outputName: $('output-name'),
    rename: $('rename'),
    renameText: $('rename-text'),
    renameWrap: $('rename-text-wrap'),
    renameHint: $('rename-hint'),
    signButton: $('sign-button'),
    stopButton: $('stop-button'),
    downloadButton: $('download-button'),
    progressPanel: $('progress-panel'),
    progressTitle: $('progress-title'),
    progressPercent: $('progress-percent'),
    progressFill: $('progress-fill'),
    progressMessage: $('progress-message'),
    resultPanel: $('result-panel'),
    diligence: $('diligence-text'),
    configStatus: $('config-status'),
};

const state = {
    analyzing: false,
    signing: false,
    stopRequested: false,
    lastReport: null,
    zipBlob: null,
    zipName: '',
    downloaded: false,
};

function refreshAssistant() {
    if (typeof updateAssistant === 'function') updateAssistant();
}

/* ---------- Idioma ---------- */
function initLang() {
    ui.langSelect.innerHTML = Object.entries(LANGS)
        .map(([code, name]) => `<option value="${code}">${escapeHtml(name)}</option>`).join('');
    ui.langSelect.value = LANG;
    ui.langSelect.addEventListener('change', () => setLang(ui.langSelect.value));
    applyI18n();
}

document.addEventListener('langchange', () => {
    ui.langSelect.value = LANG;
    updateRenameUi();
    renderAnalysis();
    if (state.lastReport) renderReport(state.lastReport);
    if (!Docs.list.length) ui.filesStatus.textContent = t('files.none');
});

/* ---------- Configuración ---------- */
let saveTimer = null;
function configChanged() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
        const ok = storeConfig(collectRules(), ui.diligence.value);
        ui.configStatus.style.color = ok ? 'var(--accent-strong)' : 'var(--warn)';
        ui.configStatus.textContent = ok ? t('cfg.saved') : '';
        renderAnalysis(); // o aviso "sen regra" depende das regras
    }, 400);
}

function applyConfig(cfg) {
    ui.diligence.value = cfg.diligence;
    renderRules(cfg.rules, { onChange: configChanged });
}

function initConfig() {
    applyConfig(loadStoredConfig());
    ui.diligence.addEventListener('input', () => { redrawAllRules(); configChanged(); });

    $('add-rule-button').addEventListener('click', () => {
        const size = $('add-size').value;
        const orientation = $('add-orientation').value;
        if (findRule(size, orientation)) {
            ui.configStatus.style.color = 'var(--warn)';
            ui.configStatus.textContent = t('cfg.exists', { rule: `${size} · ${t('orient.' + orientation)}` });
            return;
        }
        const ctl = addRuleCard(
            { size, orientation, x: 40, y: 20, font_size: 8, max_chars: 60, width: 0, height: 0, rotation: orientation === 'Vertical' ? 90 : 0 },
            { onChange: configChanged, manual: true }
        );
        ctl.card.querySelector('details').open = true;
        ctl.card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        configChanged();
    });

    $('export-config').addEventListener('click', () => {
        const txt = serializeConfig(collectRules(), ui.diligence.value);
        downloadBlob(new Blob([txt], { type: 'text/plain;charset=utf-8' }), 'dilixencia.txt');
    });

    const importInput = $('import-input');
    $('import-config').addEventListener('click', () => importInput.click());
    importInput.addEventListener('change', async () => {
        const f = importInput.files && importInput.files[0];
        importInput.value = '';
        if (!f) return;
        const cfg = parseConfig(await f.text());
        if (!cfg.rules.length) {
            ui.configStatus.style.color = 'var(--bad)';
            ui.configStatus.textContent = t('cfg.importError');
            return;
        }
        applyConfig({ rules: cfg.rules, diligence: cfg.diligence || ui.diligence.value });
        configChanged();
        setTimeout(() => {
            ui.configStatus.style.color = 'var(--accent-strong)';
            ui.configStatus.textContent = t('cfg.imported');
        }, 450);
    });

    $('reset-config').addEventListener('click', () => {
        if (!window.confirm(t('cfg.resetConfirm'))) return;
        applyConfig({ rules: defaultRules(), diligence: t('cfg.defaultText') });
        configChanged();
    });
}

/* ---------- Renomeado ---------- */
function renameSuffix() {
    if (!ui.rename.checked) return '';
    return (ui.renameText.value || '').replace(/[\\/:*?"<>|]/g, '').trim() || '_diligenciado';
}

function updateRenameUi() {
    ui.renameWrap.style.display = ui.rename.checked ? 'block' : 'none';
    const suffix = renameSuffix() || '_diligenciado';
    ui.renameHint.innerHTML = t('out.renameHint', { example: `<code>plano.pdf → plano${escapeHtml(suffix)}.pdf</code>` });
}

/* ---------- Selección de documentos ---------- */
async function loadEntries(entries) {
    if (state.signing || state.analyzing) return;
    setDocuments(entries);
    state.zipBlob = null;
    state.lastReport = null;
    state.downloaded = false;
    ruleControllers.forEach(c => c.setConfirmed(false));
    ui.downloadButton.hidden = true;
    ui.resultPanel.innerHTML = '';
    ui.progressPanel.style.display = 'none';
    if (Docs.rootName) ui.outputName.value = safeFileName(Docs.rootName + '_diligenciado', 'documentos_diligenciados');

    if (!Docs.list.length) {
        ui.filesStatus.textContent = t('files.noPdf');
        ui.filesWarning.hidden = true;
        renderAnalysis();
        refreshAllRuleBackgrounds();
        return;
    }
    const bytes = Docs.list.reduce((s, d) => s + d.bytes, 0);
    ui.filesWarning.hidden = bytes < BIG_SELECTION;
    ui.filesWarning.textContent = t('files.tooBig', { mb: formatMb(bytes) });

    state.analyzing = true;
    ui.signButton.disabled = true;
    renderAnalysis();
    try {
        const knownCustom = collectRules().map(r => r.size).filter(s => !isStandardSize(s));
        await analyzeDocuments((n, total) => {
            ui.filesStatus.textContent = t('files.analyzing', { n, total });
        }, knownCustom);
        ui.filesStatus.textContent = '';
        ensureRulesForDocuments();
    } catch (err) {
        ui.filesStatus.textContent = (err && err.message) || String(err);
    } finally {
        state.analyzing = false;
        ui.signButton.disabled = false;
    }
    renderAnalysis();
    refreshAllRuleBackgrounds();
}

/* Crea unha regra (con vista previa aberta) para cada formato detectado que non a teña.
 * Os formatos non normalizados quedan cada un na súa tarxeta, co aviso correspondente. */
function defaultRuleFor(size, orientation) {
    const vertical = orientation === 'Vertical';
    return {
        size, orientation,
        x: vertical ? 20 : 40, y: vertical ? 40 : 20,
        font_size: 8, max_chars: vertical ? 60 : 70,
        width: 0, height: 0, rotation: vertical ? 90 : 0,
    };
}

function ensureRulesForDocuments() {
    let created = 0;
    for (const g of groupDocuments()) {
        if (g.error || !g.size || findRule(g.size, g.orientation)) continue;
        const ctl = addRuleCard(defaultRuleFor(g.size, g.orientation), { onChange: configChanged });
        if (!isStandardSize(g.size)) ctl.card.querySelector('details').open = true;
        created++;
    }
    if (created) configChanged();
}

function initFiles() {
    $('pick-folder').addEventListener('click', () => ui.folderInput.click());
    $('pick-files').addEventListener('click', () => ui.filesInput.click());
    for (const input of [ui.folderInput, ui.filesInput]) {
        input.addEventListener('change', () => {
            const entries = entriesFromInput(input);
            input.value = '';
            if (entries.length) loadEntries(entries);
        });
    }
    ['dragenter', 'dragover'].forEach(type => ui.dropzone.addEventListener(type, (e) => {
        e.preventDefault();
        ui.dropzone.classList.add('dragging');
    }));
    ['dragleave', 'dragend'].forEach(type => ui.dropzone.addEventListener(type, () => ui.dropzone.classList.remove('dragging')));
    ui.dropzone.addEventListener('drop', async (e) => {
        e.preventDefault();
        ui.dropzone.classList.remove('dragging');
        const entries = await entriesFromDrop(e.dataTransfer);
        if (entries.length) loadEntries(entries);
    });
    // Evita que soltar fóra da zona abra o PDF no navegador
    window.addEventListener('dragover', (e) => e.preventDefault());
    window.addEventListener('drop', (e) => e.preventDefault());
}

/* ---------- Grupos por tamaño e orientación ---------- */
function groupDocuments() {
    const groups = new Map();
    for (const d of Docs.list) {
        const key = d.status === 'error' ? 'error' : `${d.size}-${d.orientation}`;
        if (!groups.has(key)) groups.set(key, { key, size: d.size, orientation: d.orientation, error: d.status === 'error', docs: [] });
        groups.get(key).docs.push(d);
    }
    const order = (g) => (g.error ? 999 : sizeOrder(g.size) * 2 + ORIENTATIONS.indexOf(g.orientation));
    return [...groups.values()].sort((a, b) => order(a) - order(b));
}

function groupLabel(g) {
    if (g.error) return t('an.errors');
    const orient = g.orientation ? t('orient.' + g.orientation) : '';
    return `${sizeLabel(g.size, g.orientation)} · ${orient}`;
}

function renderAnalysis() {
    if (!Docs.list.length || state.analyzing) {
        ui.analysisPanel.innerHTML = '';
        refreshAssistant();
        return;
    }
    const openKeys = new Set([...ui.analysisPanel.querySelectorAll('details[open]')].map(el => el.dataset.key));
    const groups = groupDocuments();
    const selected = Docs.list.filter(d => d.selected).length;
    let html = `
        <div class="analysis-toolbar">
            <span class="field-note">${t('an.found', { total: Docs.list.length, sel: selected })}</span>
            <span class="actions-row">
                <button type="button" class="secondary" data-sel="all">${escapeHtml(t('an.all'))}</button>
                <button type="button" class="secondary" data-sel="none">${escapeHtml(t('an.none'))}</button>
            </span>
        </div>`;
    for (const g of groups) {
        const hasRule = !g.error && g.size && findRule(g.size, g.orientation);
        const nonStd = !g.error && g.size && !isStandardSize(g.size)
            ? `<span class="non-standard-note">${escapeHtml(t('an.nonStandard'))}</span>` : '';
        const note = nonStd + (g.error ? '' : (hasRule ? '' : `<span class="no-rule">${escapeHtml(t('an.noRule'))}</span>`));
        const allSel = !g.error && g.docs.every(d => d.selected);
        const groupToggle = g.error ? '' : `<input type="checkbox" class="sel-group" ${allSel ? 'checked' : ''}>`;
        const files = g.docs.map(d => {
            const cb = d.status === 'error'
                ? '<input type="checkbox" disabled>'
                : `<input type="checkbox" class="sel-doc" data-id="${d.id}" ${d.selected ? 'checked' : ''}>`;
            const extra = d.status === 'error'
                ? ` <span class="no-rule">${escapeHtml(d.error)}</span>`
                : ` <span class="doc-meta">${escapeHtml(t('an.pages', { n: d.pages }))}</span>`;
            return `<li><label class="doc-row">${cb}<span class="doc-path" title="${escapeHtml(d.path)}">${escapeHtml(d.path)}</span>${extra}</label></li>`;
        }).join('');
        html += `
            <details class="analysis-group" data-key="${escapeHtml(g.key)}" ${openKeys.has(g.key) ? 'open' : ''}>
                <summary>
                    <span>${groupToggle} ${escapeHtml(groupLabel(g))} ${note}</span>
                    <span class="count">${escapeHtml(t('an.docs', { n: g.docs.length }))}</span>
                </summary>
                <ul class="analysis-files">${files}</ul>
            </details>`;
    }
    ui.analysisPanel.innerHTML = html;
    refreshAssistant();
}

function initAnalysisPanel() {
    ui.analysisPanel.addEventListener('change', (e) => {
        const el = e.target;
        if (el.classList.contains('sel-doc')) {
            const d = findDocument(el.dataset.id);
            if (d) d.selected = el.checked;
        } else if (el.classList.contains('sel-group')) {
            const key = el.closest('details').dataset.key;
            groupDocuments().find(g => g.key === key)?.docs.forEach(d => { if (d.status !== 'error') d.selected = el.checked; });
        } else {
            return;
        }
        renderAnalysis();
    });
    ui.analysisPanel.addEventListener('click', (e) => {
        if (e.target.matches('summary input')) e.stopPropagation(); // a casiña non abre/pecha o grupo
        const b = e.target.closest('[data-sel]');
        if (!b) return;
        Docs.list.forEach(d => { if (d.status !== 'error') d.selected = b.dataset.sel === 'all'; });
        renderAnalysis();
    });
}

/* ---------- Progreso e resultados ---------- */
function setProgress(current, total, message) {
    const percent = total ? Math.round((current / total) * 100) : 0;
    ui.progressPanel.style.display = 'block';
    ui.progressTitle.textContent = t('sign.progress', { n: current, total });
    ui.progressPercent.textContent = `${percent}%`;
    ui.progressFill.style.width = `${percent}%`;
    ui.progressMessage.textContent = message || '';
}

function renderReport(report) {
    const files = report.files;
    const count = (s) => files.filter(f => f.status === s).length;
    const rows = files.map(f => `
        <tr>
            <td class="${f.status === 'ok' ? 'ok' : (f.status === 'skipped' ? 'skipped' : 'bad')}">${escapeHtml(t('status.' + f.status))}</td>
            <td>${escapeHtml(f.size ? `${sizeLabel(f.size, f.orientation)} ${t('orient.' + f.orientation)}` : '')}</td>
            <td>${escapeHtml(f.target || f.source)}</td>
            <td>${escapeHtml(f.messageKey ? t(f.messageKey) : (f.message || ''))}</td>
        </tr>`).join('');
    ui.resultPanel.innerHTML = `
        <div class="stats">
            <div class="stat"><strong>${count('ok')}</strong><span>${escapeHtml(t('res.ok'))}</span></div>
            <div class="stat"><strong>${count('skipped')}</strong><span>${escapeHtml(t('res.skipped'))}</span></div>
            <div class="stat"><strong>${count('error') + count('canceled')}</strong><span>${escapeHtml(t('res.errors'))}</span></div>
        </div>
        <div class="table-wrap"><table>
            <thead><tr><th>${escapeHtml(t('res.status'))}</th><th>${escapeHtml(t('res.format'))}</th><th>${escapeHtml(t('res.document'))}</th><th>${escapeHtml(t('res.message'))}</th></tr></thead>
            <tbody>${rows}</tbody>
        </table></div>`;
}

/* ---------- Firma ---------- */
function outputPath(doc, suffix) {
    const name = suffix ? doc.name.replace(/(\.pdf)?$/i, (m) => suffix + (m || '.pdf')) : doc.name;
    return doc.dir ? `${doc.dir}/${name}` : name;
}

function setSigningUi(on) {
    state.signing = on;
    ui.signButton.disabled = on;
    ui.stopButton.hidden = !on;
    ui.stopButton.disabled = false;
    document.querySelectorAll('#pick-folder, #pick-files').forEach(b => { b.disabled = on; });
    refreshAssistant();
}

async function runSigning() {
    const docs = Docs.list.filter(d => d.selected && d.status === 'ok');
    if (!docs.length) {
        ui.progressPanel.style.display = 'block';
        ui.progressTitle.textContent = '';
        ui.progressPercent.textContent = '';
        ui.progressFill.style.width = '0';
        ui.progressMessage.textContent = t('sign.nothing');
        return;
    }
    if (typeof JSZip === 'undefined') {
        ui.progressMessage.textContent = 'JSZip';
        return;
    }

    const text = ui.diligence.value;
    const suffix = renameSuffix();
    const zip = new JSZip();
    const report = {
        generated: new Date().toISOString(),
        diligence: text.replace(/\s+/g, ' ').trim(),
        rules: collectRules(),
        files: [],
    };
    state.stopRequested = false;
    state.zipBlob = null;
    state.downloaded = false;
    ui.downloadButton.hidden = true;
    ui.resultPanel.innerHTML = '';
    setSigningUi(true);
    setProgress(0, docs.length, t('sign.preparing'));

    let stoppedAt = -1;
    try {
        for (let i = 0; i < docs.length; i++) {
            const d = docs[i];
            if (state.stopRequested) { stoppedAt = i; break; }
            const rule = d.size ? findRule(d.size, d.orientation) : null;
            const item = { source: d.path, target: '', size: d.size, orientation: d.orientation, status: 'ok', message: '', messageKey: '' };

            if (!rule) {
                setProgress(i, docs.length, t('sign.copying', { name: d.path }));
                item.target = d.path;
                zip.file(d.path, d.file);
                item.status = 'skipped';
                item.messageKey = 'msg.noRule';
                report.files.push(item);
                continue;
            }

            setProgress(i, docs.length, t('sign.signing', { name: d.path }));
            try {
                const b64 = await fileToBase64(d.file);
                const signed = await Signer.sign(b64, buildExtraParams(text, rule));
                item.target = outputPath(d, suffix);
                zip.file(item.target, signed, { base64: true });
                item.messageKey = 'msg.signed';
            } catch (err) {
                if (Signer.isCancel(err)) {
                    item.status = 'canceled';
                    item.messageKey = 'msg.userCanceled';
                    report.files.push(item);
                    stoppedAt = i + 1;
                    break;
                }
                item.status = 'error';
                item.message = (err && err.message) || String(err);
            }
            report.files.push(item);
        }
        if (stoppedAt >= 0) {
            docs.slice(stoppedAt).forEach(d => report.files.push({
                source: d.path, target: '', size: d.size, orientation: d.orientation,
                status: 'canceled', message: '', messageKey: 'msg.notProcessed',
            }));
        }

        const stored = report.files.filter(f => f.status === 'ok' || f.status === 'skipped').length;
        if (stored) {
            setProgress(docs.length, docs.length, t('sign.zipping'));
            const plainReport = { ...report, files: report.files.map(({ messageKey, ...f }) => ({ ...f, message: f.message || (messageKey ? t(messageKey) : '') })) };
            zip.file('_informe_firma.json', JSON.stringify(plainReport, null, 2));
            // Os PDF xa van comprimidos: STORE é moito máis rápido
            state.zipBlob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
            state.zipName = safeFileName(ui.outputName.value, 'documentos_diligenciados').replace(/\.zip$/i, '') + '.zip';
            ui.downloadButton.hidden = false;
        }
        const done = report.files.filter(f => f.status !== 'canceled').length;
        setProgress(done, docs.length, stoppedAt >= 0 ? t('sign.canceled') : t('sign.done'));
    } catch (err) {
        ui.progressMessage.textContent = (err && err.message) || String(err);
    } finally {
        state.lastReport = report;
        renderReport(report);
        setSigningUi(false);
    }
}

function initSigning() {
    ui.signButton.addEventListener('click', () => { if (!state.signing && !state.analyzing) runSigning(); });
    ui.stopButton.addEventListener('click', () => {
        state.stopRequested = true;
        ui.stopButton.disabled = true;
    });
    ui.downloadButton.addEventListener('click', () => {
        if (!state.zipBlob) return;
        downloadBlob(state.zipBlob, state.zipName);
        state.downloaded = true;
        refreshAssistant();
    });
    window.addEventListener('beforeunload', (e) => {
        if (state.signing) { e.preventDefault(); e.returnValue = t('sign.busyLeave'); }
    });
}

/* ---------- Arranque ---------- */
initLang();
initConfig();
initFiles();
initAnalysisPanel();
initSigning();
ui.rename.addEventListener('change', updateRenameUi);
ui.renameText.addEventListener('input', updateRenameUi);
updateRenameUi();
