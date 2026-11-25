import { fmtMeta, escHtml } from './meta.js';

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
    (item.description ? '<p>' + escHtml(item.description) + '</p>' : '') + '</td></tr>';
  html += '<tr><td class="half"><span class="lbl">Do:</span>' + list(item.do) + '</td>' +
    '<td class="half"><span class="lbl">Do NOT:</span>' + list(item['do-not']) + '</td></tr>';
  html += '<tr><td colspan="2"><span class="lbl">Beispiele:</span>' + list(item.examples) + '</td></tr>';
  html += '</table></div>';
  return html;
}

export function renderDoc(doc, container) {
  let html = '<h1 class="doc-title">' + escHtml(doc.title) + '</h1>';

  doc.parts.forEach(function (part, partIndex) {
    html += '<section class="part">';
    html += '<h2 class="part-title">' + (partIndex + 1) + '. ' + escHtml(part.title) + '</h2>';
    if (part.intro) html += '<p class="part-intro">' + escHtml(part.intro) + '</p>';

    part.sections.forEach(function (section, sectionIndex) {
      html += '<section class="section">';
      html += '<h3 class="section-title">' + (partIndex + 1) + '.' + (sectionIndex + 1) + ' ' +
        escHtml(section.title) + '</h3>';
      section.items.forEach(function (item) {
        html += renderItem(item);
      });
      html += '</section>';
    });

    html += '</section>';
  });

  if (doc.glossary && doc.glossary.length) {
    html += '<section class="part"><h2 class="part-title">Glossar</h2>' + list(doc.glossary) + '</section>';
  }

  container.innerHTML = html;
}

export function printDoc() {
  window.print();
}
