import pdfMake from 'pdfmake/build/pdfmake.js';
import vfs from 'pdfmake/build/vfs_fonts.js';
import { fmtMeta, mdToPlain } from './meta.js';

pdfMake.addVirtualFileSystem(vfs);

function cellList(label, values) {
  const stack = [{ text: label, bold: true, margin: [0, 0, 0, 2] }];
  if (values && values.length) {
    stack.push({ ul: values.map(function (value) { return { text: value, fontSize: 9 }; }) });
  } else {
    stack.push({ text: ' ', fontSize: 9 });
  }
  return { stack };
}

function itemTable(item) {
  const meta = fmtMeta(item);
  const titleStack = [{ text: item.title, bold: true, fontSize: 11 }];
  if (meta) {
    titleStack.push({ text: meta, fontSize: 8, color: '#555555', margin: [0, 1, 0, 0] });
  }

  const body = [
    [{ stack: titleStack, colSpan: 2 }, {}],
    [cellList('Personal', item.personal), cellList('Material', item.material)],
    [{
      stack: [
        { text: 'Kurzbeschreibung', bold: true, margin: [0, 0, 0, 2] },
        { text: mdToPlain(item.description) || ' ', fontSize: 9 },
      ],
      colSpan: 2,
    }, {}],
    [cellList('Do:', item.do), cellList('Do NOT:', item.dont)],
    [{
      stack: [
        { text: 'Beispiele:', bold: true, margin: [0, 0, 0, 2] },
        item.examples && item.examples.length
          ? { ul: item.examples.map(function (value) { return { text: value, fontSize: 9 }; }) }
          : { text: ' ', fontSize: 9 },
      ],
      colSpan: 2,
    }, {}],
  ];

  return {
    table: { widths: ['*', '*'], body },
    layout: {
      hLineColor: '#888888',
      vLineColor: '#888888',
      hLineWidth: function () { return 0.5; },
      vLineWidth: function () { return 0.5; },
      paddingLeft: function () { return 4; },
      paddingRight: function () { return 4; },
      paddingTop: function () { return 3; },
      paddingBottom: function () { return 3; },
    },
    margin: [0, 0, 0, 12],
  };
}

export function buildDocDefinition(doc) {
  const content = [];
  doc.parts.forEach(function (part) {
    content.push({ text: part.title, style: 'part' });
    if (part.intro) content.push({ text: mdToPlain(part.intro), style: 'intro' });
    part.sections.forEach(function (section) {
      content.push({ text: section.title, style: 'section' });
      if (section.text) content.push({ text: section.text, margin: [0, 0, 0, 6] });
      section.items.forEach(function (item) {
        content.push(itemTable(item));
      });
    });
  });

  if (doc.glossary && doc.glossary.length) {
    content.push({ text: 'Glossar', style: 'part' });
    content.push({ ul: doc.glossary.map(function (entry) { return { text: entry }; }) });
  }

  return {
    content,
    defaultStyle: { fontSize: 9.5 },
    styles: {
      part: { fontSize: 15, bold: true, margin: [0, 16, 0, 4] },
      section: { fontSize: 12, bold: true, margin: [0, 10, 0, 4] },
      intro: { italics: true, margin: [0, 0, 0, 6] },
    },
    footer: function (currentPage, pageCount) {
      return { text: currentPage + ' / ' + pageCount, alignment: 'center', fontSize: 9 };
    },
  };
}

export function downloadPdf(doc, filename) {
  return pdfMake.createPdf(buildDocDefinition(doc)).download(filename);
}
