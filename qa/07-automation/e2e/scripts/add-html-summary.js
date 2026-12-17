'use strict';

const fs = require('node:fs');

const [summaryPath, htmlPath] = process.argv.slice(2);
const { tests } = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
const html = fs.readFileSync(htmlPath, 'utf8');

function escapeHtml(value) {
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value).replace(/[&<>"']/g, (character) => entities[character]);
}

function renderTest(test) {
  const context = [test.project, test.openDefect].filter(Boolean).join(' · ');
  const reason = test.openDefectReason || test.skipReason;
  return `<li>
    <span class="outcome-test-title">${escapeHtml(test.title)}</span>
    ${context ? `<span class="outcome-test-context">${escapeHtml(context)}</span>` : ''}
    ${reason ? `<p>${escapeHtml(reason)}</p>` : ''}
  </li>`;
}

const outcomes = [
  ['passed', 'Aprobadas'],
  ['expected-fail', 'Fallos esperados'],
  ['failed', 'Fallos inesperados'],
  ['skipped', 'Omitidas'],
  ['flaky', 'Intermitentes'],
].map(([status, label]) => ({ status, label, cases: tests.filter((test) => test.status === status) }))
  .filter(({ status, cases }) => status !== 'flaky' || cases.length > 0);

const outcomeButtons = outcomes.map(({ status, label, cases }) => `
    <button type="button" aria-expanded="false" aria-controls="outcome-${status}">
      <span>${label}</span><strong>${cases.length}</strong>
    </button>`).join('');

const outcomePanels = outcomes.map(({ status, label, cases }) => {
  const list = cases.length > 0
    ? `<ul tabindex="0" aria-labelledby="outcome-label-${status}">${cases.map(renderTest).join('')}</ul>`
    : '<p>No hay pruebas en esta categoría.</p>';
  return `
  <section class="outcome-panel" id="outcome-${status}" aria-labelledby="outcome-label-${status}" hidden>
    <h3 id="outcome-label-${status}">${label}</h3>
    ${list}
  </section>`;
}).join('');

const summary = `
<section id="run-outcome-summary" lang="es" aria-labelledby="run-outcome-title">
  <h2 id="run-outcome-title">Resumen de ejecución</h2>
  <div class="outcome-buttons" role="group" aria-label="Categorías de resultados">${outcomeButtons}
  </div>${outcomePanels}
</section>
<script>
  (() => {
    const buttons = document.querySelectorAll('#run-outcome-summary .outcome-buttons button');
    for (const button of buttons) {
      button.addEventListener('click', () => {
        const open = button.getAttribute('aria-expanded') === 'false';
        for (const control of buttons) {
          const expanded = open && control === button;
          control.setAttribute('aria-expanded', String(expanded));
          document.getElementById(control.getAttribute('aria-controls')).hidden = !expanded;
        }
      });
    }
  })();
</script>`;

const styles = `
<style>
  #run-outcome-summary {
    box-sizing: border-box;
    max-width: 1000px;
    margin: 20px auto 0;
    padding: 0 16px;
  }
  #run-outcome-summary h2 { margin: 0 0 10px; font-size: 18px; }
  #run-outcome-summary .outcome-buttons {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(140px, 100%), 1fr));
    gap: 8px;
    margin: 0;
  }
  #run-outcome-summary button,
  #run-outcome-summary .outcome-panel {
    padding: 8px 12px;
    border: 1px solid color-mix(in srgb, currentColor 20%, transparent);
    border-radius: 6px;
  }
  #run-outcome-summary button {
    background: transparent;
    color: inherit;
    cursor: pointer;
    font: inherit;
    text-align: start;
  }
  #run-outcome-summary button:hover,
  #run-outcome-summary button[aria-expanded="true"] {
    border-color: currentColor;
    background: color-mix(in srgb, currentColor 7%, transparent);
  }
  #run-outcome-summary button span { display: block; font-weight: 600; }
  #run-outcome-summary button strong { font-size: 22px; font-variant-numeric: tabular-nums; }
  #run-outcome-summary .outcome-panel { margin-top: 8px; }
  #run-outcome-summary .outcome-panel[hidden] { display: none; }
  #run-outcome-summary h3 { margin: 0; font-size: 16px; }
  #run-outcome-summary ul { max-height: 26rem; overflow-y: auto; margin: 8px 0 0; padding: 0 24px; }
  #run-outcome-summary li { padding: 6px 0; overflow-wrap: anywhere; }
  #run-outcome-summary .outcome-test-title { font-weight: 600; }
  #run-outcome-summary .outcome-test-context { display: block; font-size: 0.875em; }
  #run-outcome-summary p { margin: 4px 0; }
</style>`;

const headToBody = /(<\/head>\s*<body\b[^>]*>)/i;
if (!headToBody.test(html)) {
  throw new Error('Could not locate the head and body of the Playwright HTML report');
}

// The summary sits outside Playwright's application root, preserving the report and its attachments.
fs.writeFileSync(htmlPath, html.replace(headToBody, (_, boundary) => `${styles}\n${boundary}${summary}`), 'utf8');
