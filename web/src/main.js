import { content } from './data.js';
import { createSelection } from './selection.js';
import { generateLatex } from './tex.js';
import { downloadPdf } from './pdf.js';
import { renderDoc, renderToc, wireTocScroll } from './html-view.js';
import { createPhaseBar, filterByPhase } from './phases.js';

const previewEl = document.getElementById('preview');
const tocEl = document.getElementById('toc');
const contentEl = document.querySelector('.content');
const loadingEl = document.getElementById('loading');
const btnTex = document.getElementById('btn-tex');
const btnPdf = document.getElementById('btn-pdf');

// There is a single locale for now. data.js exposes the locale list, so the
// language selector only needs to come back when more content trees appear.
const locale = content.locales[0] || 'de';
document.documentElement.lang = locale;

// The document title from the content metadata drives the browser tab title
// and the sidebar heading.
const doc = content.getDoc(locale);
document.title = doc.title;
document.getElementById('app-title').textContent = doc.title;

let activePhase = '';

// The selection is the single source of truth. The phase filter runs inside it
// (as transform), so the count, web edition, TOC, and downloads all reflect the
// active phase. Toggling a chip just changes the state and re-runs sync().
const selection = createSelection({
  data: doc,
  profiles: content.getProfiles(locale),
  treeEl: document.getElementById('tree'),
  profileEl: document.getElementById('profile'),
  descEl: document.getElementById('profile-desc'),
  countEl: document.getElementById('count'),
  allBtn: document.getElementById('all'),
  noneBtn: document.getElementById('none'),
  transform: function (doc) { return filterByPhase(doc, activePhase); },
  onChange: function (selected) {
    renderDoc(selected, previewEl);
    renderToc(selected, tocEl);
  },
});

const phaseBar = createPhaseBar(document.getElementById('phases'), function (phase) {
  activePhase = phase && phase !== activePhase ? phase : '';
  phaseBar.setActive(activePhase);
  selection.refresh();
});
phaseBar.setActive('');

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
  downloadText(generateLatex(selection.selectedData()), 'leitfaden.tex');
});

btnPdf.addEventListener('click', async function () {
  btnTex.disabled = true;
  btnPdf.disabled = true;
  loadingEl.hidden = false;

  try {
    await downloadPdf(selection.selectedData(), 'leitfaden.pdf');
  } catch (error) {
    window.alert('PDF-Fehler: ' + error.message);
  } finally {
    loadingEl.hidden = true;
    btnTex.disabled = false;
    btnPdf.disabled = false;
  }
});

// TOC jumps use a short scripted scroll instead of native smooth scrolling.
wireTocScroll(tocEl, contentEl);
