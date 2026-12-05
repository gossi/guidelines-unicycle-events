import pdfMake from 'pdfmake/build/pdfmake.js';
import vfs from 'pdfmake/build/vfs_fonts.js';
import { fmtMeta, formatAuthors, mdToPlain } from './meta.js';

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
  content.push({ text: doc.title, style: 'docTitle' });
  if (doc.authors && doc.authors.length) {
    content.push({ text: formatAuthors(doc.authors), style: 'docAuthors' });
  }
  if (doc.abstract) {
    content.push({ text: mdToPlain(doc.abstract), style: 'docAbstract' });
  }
  doc.chapters.forEach(function (chapter) {
    content.push({ text: chapter.title, style: 'chapter' });
    if (chapter.intro) content.push({ text: mdToPlain(chapter.intro), style: 'intro' });
    chapter.sections.forEach(function (section) {
      content.push({ text: section.title, style: 'section' });
      if (section.text) content.push({ text: mdToPlain(section.text), margin: [0, 0, 0, 6] });
      section.items.forEach(function (item) {
        content.push(itemTable(item));
      });
    });
  });

  return {
    content,
    defaultStyle: { fontSize: 9.5 },
    styles: {
      docTitle: { fontSize: 20, bold: true, margin: [0, 0, 0, 4] },
      docAuthors: { fontSize: 11, color: '#555555', margin: [0, 0, 0, 10] },
      docAbstract: { italics: true, margin: [0, 0, 0, 14] },
      chapter: { fontSize: 15, bold: true, margin: [0, 16, 0, 4] },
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
