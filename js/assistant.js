/* Asistente: barra de pasos e caixa "Seguinte paso" segundo o estado da páxina */
'use strict';

const stepperEl = document.getElementById('stepper');
const assistantEl = document.getElementById('assistant');

/* Regras que hai que revisar: as visibles que teñen documentos */
function rulesToReview() {
    return [...ruleControllers]
        .filter(c => documentsFor(c.state.size, c.state.orientation).length > 0)
        .sort((a, b) => ruleSortKey(a.state) - ruleSortKey(b.state));
}

function flowState() {
    const hasDocs = Docs.list.some(d => d.status === 'ok');
    const review = rulesToReview();
    const pending = review.filter(c => !c.confirmed);
    const selected = Docs.list.filter(d => d.selected && d.status === 'ok').length;
    return { hasDocs, review, pending, selected };
}

function scrollToEl(el) {
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    el.classList.remove('flash');
    void el.offsetWidth; // reinicia a animación
    el.classList.add('flash');
}

function reviewRule(ctl) {
    const details = ctl.card.querySelector('details');
    details.open = true;
    scrollToEl(ctl.card);
}

function renderStepper(f) {
    const s1 = f.hasDocs ? 'done' : 'current';
    const s2 = !f.hasDocs ? 'todo' : (f.pending.length ? 'current' : 'done');
    const signed = !!state.lastReport && !state.signing;
    const s3 = state.signing ? 'current' : (signed && state.zipBlob ? 'done' : (f.hasDocs && !f.pending.length ? 'current' : 'todo'));
    const s4 = state.downloaded ? 'done' : (state.zipBlob && !state.signing ? 'current' : 'todo');
    const steps = [
        ['stp.1', s1, 'step-docs'],
        ['stp.2', s2, 'step-rules'],
        ['stp.3', s3, 'step-sign'],
        ['stp.4', s4, 'step-sign'],
    ];
    stepperEl.innerHTML = steps.map(([key, st, target], i) => `
        <li class="step ${st}">
            <button type="button" data-target="${target}" ${st === 'current' ? 'aria-current="step"' : ''}>
                <span class="step-dot">${st === 'done' ? '✓' : i + 1}</span>
                <span class="step-text">
                    <span class="step-name">${escapeHtml(t(key))}</span>
                    <span class="step-state">${escapeHtml(t('stp.' + st))}</span>
                </span>
            </button>
        </li>`).join('');
}

function assistantContent(f) {
    if (state.analyzing) {
        return { kind: 'busy', title: t('assist.analyzing.title'), text: t('assist.analyzing.text') };
    }
    if (state.signing) {
        return { kind: 'busy', title: t('assist.signing.title'), text: t('assist.signing.text') };
    }
    if (!f.hasDocs) {
        return { kind: 'start', title: t('assist.start.title'), text: t('assist.start.text'), btn: t('assist.start.btn'), action: () => $('pick-folder').click() };
    }
    if (state.zipBlob && !state.downloaded) {
        return { kind: 'go', title: t('assist.download.title'), text: t('assist.download.text'), btn: t('assist.download.btn'), action: () => ui.downloadButton.click() };
    }
    if (state.downloaded) {
        return { kind: 'done', title: t('assist.done.title'), text: t('assist.done.text'), btn: t('assist.done.btn'), href: normUrl('anx9b') };
    }
    if (f.pending.length) {
        const next = f.pending[0];
        const nonStd = f.review.filter(c => !isStandardSize(c.state.size)).length;
        return {
            kind: 'review',
            title: t('assist.review.title', { done: f.review.length - f.pending.length, total: f.review.length }),
            text: t('assist.review.text') + (nonStd ? ' ' + t('assist.review.nonStd', { n: nonStd }) : ''),
            btn: t('assist.review.btn', { format: ruleTitle(next.state) }),
            action: () => reviewRule(next),
        };
    }
    if (!f.selected) {
        return { kind: 'warn', title: t('assist.noSel.title'), text: t('assist.noSel.text') };
    }
    return {
        kind: 'go', title: t('assist.ready.title'), text: t('assist.ready.text', { n: f.selected }),
        btn: t('assist.ready.btn'), action: () => { scrollToEl($('step-sign')); ui.signButton.focus({ preventScroll: true }); },
    };
}

let assistantAction = null;

function updateAssistant() {
    const f = flowState();
    renderStepper(f);
    const c = assistantContent(f);
    assistantAction = c.action || null;
    const icon = { busy: '<span class="spinner"></span>', start: '👋', review: '🎯', go: '✍️', warn: '⚠️', done: '✅' }[c.kind] || '➜';
    let btn = '';
    if (c.href) btn = `<a class="button" href="${escapeHtml(c.href)}" target="_blank" rel="noopener">${escapeHtml(c.btn)} ↗</a>`;
    else if (c.btn) btn = `<button type="button" class="assistant-go">${escapeHtml(c.btn)} →</button>`;
    assistantEl.className = 'assistant ' + c.kind;
    assistantEl.innerHTML = `
        <div class="assistant-icon" aria-hidden="true">${icon}</div>
        <div class="assistant-body">
            <span class="assistant-label">${escapeHtml(t('assist.label'))}</span>
            <strong>${escapeHtml(c.title)}</strong>
            <p>${escapeHtml(c.text)}</p>
        </div>
        ${btn ? `<div class="assistant-action">${btn}</div>` : ''}`;
}

assistantEl.addEventListener('click', (e) => {
    if (e.target.closest('.assistant-go') && assistantAction) assistantAction();
});
stepperEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-target]');
    if (b) scrollToEl(document.getElementById(b.dataset.target));
});
document.addEventListener('rulesreviewed', updateAssistant);
document.addEventListener('langchange', updateAssistant);

renderNormativa();
updateAssistant();
