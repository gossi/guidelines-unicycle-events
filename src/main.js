import { data, profiles } from './data.js';
import { createSelection } from './selection.js';
import { generateLatex } from './tex.js';
import { countItems } from './meta.js';
import { downloadPdf } from './pdf.js';
import { renderDoc, printDoc } from './html-view.js';

const previewWrap = document.getElementById('preview-wrap');
const previewEl = document.getElementById('preview');
const logEl = document.getElementById('log');
const loadingEl = document.getElementById('loading');
const btnTex = document.getElementById('btn-tex');
const btnPdf = document.getElementById('btn-pdf');
const btnHtml = document.getElementById('btn-html');

function setLog(message, append) {
  logEl.textContent = append ? logEl.textContent + '\n' + message : message;
}

const selection = createSelection({
  data,
  profiles,
  treeEl: document.getElementById('tree'),
  profileEl: document.getElementById('profile'),
  descEl: document.getElementById('profile-desc'),
  countEl: document.getElementById('count'),
  allBtn: document.getElementById('all'),
  noneBtn: document.getElementById('none'),
  onChange: function (selected) {
    if (!previewWrap.hidden) renderDoc(selected, previewEl);
  },
});

function downloadText(text, filename) {
  const blob = new Blob([text], { type: 'text/x-tex;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
}

btnTex.addEventListener('click', function () {
  const selected = selection.selectedData();
  setLog('Erzeuge leitfaden.tex (' + countItems(selected) + ' Arbeitspakete) …');
  downloadText(generateLatex(selected), 'leitfaden.tex');
  setLog('leitfaden.tex heruntergeladen.', true);
});

btnPdf.addEventListener('click', async function () {
  const buttons = [btnTex, btnPdf, btnHtml];
  buttons.forEach(function (button) { button.disabled = true; });
  loadingEl.hidden = false;

  const selected = selection.selectedData();
  setLog('Generiere PDF (' + countItems(selected) + ' Arbeitspakete) …');

  try {
    await downloadPdf(selected, 'leitfaden.pdf');
    setLog('leitfaden.pdf heruntergeladen.', true);
  } catch (error) {
    setLog('Fehler: ' + error.message, true);
  } finally {
    loadingEl.hidden = true;
    buttons.forEach(function (button) { button.disabled = false; });
  }
});

btnHtml.addEventListener('click', function () {
  const selected = selection.selectedData();
  renderDoc(selected, previewEl);
  previewWrap.hidden = false;
  setLog('Web-Ansicht aktualisiert (' + countItems(selected) + ' Arbeitspakete).');
  if (previewWrap.scrollIntoView) previewWrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

document.getElementById('btn-print').addEventListener('click', printDoc);
