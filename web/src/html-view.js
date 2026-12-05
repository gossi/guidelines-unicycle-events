import { fmtMeta, escHtml, mdToHtml } from './meta.js';

function list(values) {
  if (!values || !values.length) return '';
  return '<ul>' + values.map(function (value) {
    return '<li>' + escHtml(value) + '</li>';
  }).join('') + '</ul>';
}

function renderItem(item) {
  const meta = fmtMeta(item);
  let html = '<div class="item"><table>';
  html += '<tr><td colspan="2" class="title"><span class="item-title">' + escHtml(item.title) + '</span>';
  if (meta) html += '<span class="tags">' + escHtml(meta) + '</span>';
  html += '</td></tr>';
  html += '<tr><td class="half"><span class="lbl">Personal</span>' + list(item.personal) + '</td>' +
    '<td class="half"><span class="lbl">Material</span>' + list(item.material) + '</td></tr>';
  html += '<tr><td colspan="2"><span class="lbl">Kurzbeschreibung</span>' +
    (item.description ? '<div class="desc">' + mdToHtml(item.description) + '</div>' : '') + '</td></tr>';
  html += '<tr><td class="half"><span class="lbl">Do:</span>' + list(item.do) + '</td>' +
    '<td class="half"><span class="lbl">Do NOT:</span>' + list(item.dont) + '</td></tr>';
  html += '<tr><td colspan="2"><span class="lbl">Beispiele:</span>' + list(item.examples) + '</td></tr>';
  html += '</table></div>';
  return html;
}

export function renderDoc(doc, container) {
  let html = '<h1 class="doc-title">' + escHtml(doc.title) + '</h1>';

  doc.chapters.forEach(function (chapter, chapterIndex) {
    html += '<section class="chapter">';
    html += '<h2 class="chapter-title" id="kapitel-' + (chapterIndex + 1) + '">' +
      (chapterIndex + 1) + '. ' + escHtml(chapter.title) + '</h2>';
    if (chapter.intro) html += '<div class="chapter-intro">' + mdToHtml(chapter.intro) + '</div>';

    chapter.sections.forEach(function (section, sectionIndex) {
      html += '<section class="section">';
      html += '<h3 class="section-title" id="abschnitt-' + (chapterIndex + 1) + '-' + (sectionIndex + 1) + '">' +
        (chapterIndex + 1) + '.' + (sectionIndex + 1) + ' ' + escHtml(section.title) + '</h3>';
      if (section.text) html += '<div class="section-text">' + mdToHtml(section.text) + '</div>';
      section.items.forEach(function (item) {
        html += renderItem(item);
      });
      html += '</section>';
    });

    html += '</section>';
  });

  if (doc.glossary && doc.glossary.length) {
    html += '<section class="chapter"><h2 class="chapter-title" id="glossar">Glossar</h2>' + list(doc.glossary) + '</section>';
  }

  container.innerHTML = html;
}

// The TOC links to the heading ids renderDoc assigns, using the same
// selection-relative numbering. It rebuilds on every selection change.
export function renderToc(doc, container) {
  let html = '<div class="toc-title">Inhalt</div>';

  doc.chapters.forEach(function (chapter, chapterIndex) {
    html += '<a class="toc-chapter" href="#kapitel-' + (chapterIndex + 1) + '">' +
      escHtml((chapterIndex + 1) + '. ' + chapter.title) + '</a>';
    chapter.sections.forEach(function (section, sectionIndex) {
      html += '<a class="toc-section" href="#abschnitt-' + (chapterIndex + 1) + '-' + (sectionIndex + 1) + '">' +
        escHtml((chapterIndex + 1) + '.' + (sectionIndex + 1) + ' ' + section.title) + '</a>';
    });
  });

  if (doc.glossary && doc.glossary.length) {
    html += '<a class="toc-chapter" href="#glossar">Glossar</a>';
  }

  container.innerHTML = html;
  container.hidden = !doc.chapters.length;
}

// TOC clicks scroll the content pane themselves, in ~120ms. The native
// smooth scroll runs fixed at half a second or more, which feels sluggish
// for short hops; CSS scroll-behavior stays off because it would also
// smooth these scripted writes.
export function wireTocScroll(tocEl, scrollEl) {
  const DURATION_MS = 120;

  tocEl.addEventListener('click', function (event) {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    event.preventDefault();
    const target = document.getElementById(link.hash.slice(1));
    if (!target) return;

    const start = scrollEl.scrollTop;
    const end = target.getBoundingClientRect().top - scrollEl.getBoundingClientRect().top + start - 16;
    const distance = end - start;
    if (!distance) return;

    const t0 = performance.now();
    requestAnimationFrame(function step(now) {
      const p = Math.min((now - t0) / DURATION_MS, 1);
      const eased = 1 - (1 - p) * (1 - p);
      scrollEl.scrollTop = start + distance * eased;
      if (p < 1) requestAnimationFrame(step);
    });
  });
}
