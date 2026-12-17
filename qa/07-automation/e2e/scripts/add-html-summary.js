'use strict';

const fs = require('node:fs');

const [summaryPath, htmlPath] = process.argv.slice(2);
const { totals } = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
const html = fs.readFileSync(htmlPath, 'utf8');

const outcomes = [
  ['Aprobadas', totals.passed],
  ['Fallos esperados', totals['expected-fail']],
  ['Fallos inesperados', totals.failed],
  ['Omitidas', totals.skipped],
];
if (totals.flaky > 0) outcomes.push(['Intermitentes', totals.flaky]);

const outcomeItems = outcomes.map(([label, count]) => `
    <div><dt>${label}</dt><dd>${count}</dd></div>`).join('');

const summary = `
<section id="run-outcome-summary" lang="es" aria-labelledby="run-outcome-title">
  <h2 id="run-outcome-title">Resumen de ejecución</h2>
  <dl>${outcomeItems}
  </dl>
</section>`;

const styles = `
<style>
  #run-outcome-summary {
    box-sizing: border-box;
    max-width: 1000px;
    margin: 20px auto 0;
    padding: 0 16px;
  }
  #run-outcome-summary h2 { margin: 0 0 10px; font-size: 18px; }
  #run-outcome-summary dl {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(140px, 100%), 1fr));
    gap: 8px;
    margin: 0;
  }
  #run-outcome-summary dl > div {
    padding: 8px 12px;
    border: 1px solid color-mix(in srgb, currentColor 20%, transparent);
    border-radius: 6px;
  }
  #run-outcome-summary dt { font-weight: 600; }
  #run-outcome-summary dd { margin: 0; font-size: 22px; font-variant-numeric: tabular-nums; }
</style>`;

const headToBody = /(<\/head>\s*<body\b[^>]*>)/i;
if (!headToBody.test(html)) {
  throw new Error('Could not locate the head and body of the Playwright HTML report');
}

// The summary sits outside Playwright's application root, preserving the report and its attachments.
fs.writeFileSync(htmlPath, html.replace(headToBody, `${styles}\n$1${summary}`), 'utf8');
