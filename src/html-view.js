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
