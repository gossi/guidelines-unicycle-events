import { fmtMeta, mdToPlain } from './meta.js';

export function escTex(value) {
  const replacements = {
    '&': '\\&', '%': '\\%', '$': '\\$', '#': '\\#', '_': '\\_',
    '{': '\\{', '}': '\\}', '~': '\\textasciitilde{}',
    '^': '\\textasciicircum{}', '\\': '\\textbackslash{}',
  };
  let out = '';
  for (const char of String(value)) {
    out += replacements[char] !== undefined ? replacements[char] : char;
  }
  const unicode = [
    ['→', '$\\rightarrow$'], ['…', '\\dots{}'], ['‑', '-'],
    ['–', '--'], ['—', '---'], ['„', ',,'], ['“', '``'],
    ['”', "''"], ['’', "'"], ['‚', ','], ['·', '\\textperiodcentered{}'],
  ];
  for (const [from, to] of unicode) {
    out = out.split(from).join(to);
  }
  return out;
}

function texListCell(label, values) {
  let cell = '\\textbf{' + escTex(label) + '}';
  if (values && values.length) {
    cell += '\\par\\begin{itemize}\n';
    cell += values.map(function (value) { return '\\item ' + escTex(value); }).join('\n');
    cell += '\n\\end{itemize}';
  }
  return cell;
}

function texItem(item) {
  const wide = '\\dimexpr\\linewidth-2\\arrayrulewidth-2\\tabcolsep\\relax';
  const meta = fmtMeta(item);
  const title = '\\textbf{' + escTex(item.title) + '}' +
    (meta ? '\\par{\\small\\sffamily ' + escTex(meta) + '}' : '');

  return [
    '{\\setlength{\\tabcolsep}{6pt}%',
    '\\setlength{\\wA}{0.34\\linewidth}%',
    '\\setlength{\\wB}{\\dimexpr\\linewidth-\\wA-4\\tabcolsep-3\\arrayrulewidth\\relax}%',
    '\\begin{longtable}{|p{\\wA}|p{\\wB}|}',
    '\\hline',
    '\\multicolumn{2}{|p{' + wide + '}|}{' + title + '}\\\\',
    '\\hline',
    texListCell('Personal', item.personal) + ' & ' + texListCell('Material', item.material) + '\\\\',
    '\\hline',
    '\\multicolumn{2}{|p{' + wide + '}|}{\\textbf{Kurzbeschreibung}' +
      (item.description ? '\\par ' + escTex(mdToPlain(item.description)) : '') + '}\\\\',
    '\\hline',
    texListCell('Do:', item.do) + ' & ' + texListCell('Do NOT:', item.dont) + '\\\\',
    '\\hline',
    '\\multicolumn{2}{|p{' + wide + '}|}{' + texListCell('Beispiele:', item.examples) + '}\\\\',
    '\\hline',
    '\\end{longtable}}',
    '',
  ].join('\n');
}

export function generateLatex(doc) {
  const lines = [];
  lines.push('\\documentclass[11pt,a4paper]{article}');
  lines.push('\\usepackage[utf8]{inputenc}');
  lines.push('\\usepackage[T1]{fontenc}');
  lines.push('\\usepackage[ngerman]{babel}');
  lines.push('\\usepackage[a4paper,margin=2.2cm]{geometry}');
  lines.push('\\usepackage{array}');
  lines.push('\\usepackage{longtable}');
  lines.push('\\usepackage{enumitem}');
  lines.push('\\usepackage{xcolor}');
  lines.push('\\usepackage[colorlinks=true,linkcolor=blue!50!black]{hyperref}');
  lines.push('\\setlist[itemize]{leftmargin=1.2em,topsep=2pt,itemsep=1pt,parsep=0pt}');
  lines.push('\\setlength{\\LTleft}{0pt}');
  lines.push('\\setlength{\\LTright}{0pt}');
  lines.push('\\newlength{\\wA}');
  lines.push('\\newlength{\\wB}');
  lines.push('\\title{' + escTex(doc.title) + '}');
  lines.push('\\author{}');
  lines.push('\\date{}');
  lines.push('\\begin{document}');
  lines.push('\\maketitle');
  lines.push('\\tableofcontents');
  lines.push('\\newpage');

  doc.chapters.forEach(function (chapter) {
    lines.push('\\section{' + escTex(chapter.title) + '}');
    if (chapter.intro) lines.push(escTex(mdToPlain(chapter.intro)));
    chapter.sections.forEach(function (section) {
      lines.push('\\subsection{' + escTex(section.title) + '}');
      if (section.text) lines.push(escTex(mdToPlain(section.text)));
      section.items.forEach(function (item) {
        lines.push(texItem(item));
      });
    });
  });

  if (doc.glossary && doc.glossary.length) {
    lines.push('\\section*{Glossar}');
    lines.push('\\addcontentsline{toc}{section}{Glossar}');
    lines.push('\\begin{itemize}');
    doc.glossary.forEach(function (entry) {
      lines.push('\\item ' + escTex(entry));
    });
    lines.push('\\end{itemize}');
  }

  lines.push('\\end{document}');
  return lines.join('\n');
}
