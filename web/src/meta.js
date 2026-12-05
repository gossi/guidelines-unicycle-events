import { marked } from 'marked';

const LEVEL_LABELS = { state: 'Land', regional: 'Regional', national: 'National' };
const LEVEL_ORDER = ['state', 'regional', 'national'];
const LEVEL_VALUES = { required: 'Pflicht', recommended: 'Empfohlen' };

// Descriptions and intros are markdown coming from the CMS richtext field.
// breaks: true keeps single line breaks, which the current plain-text content
// already relies on to separate pseudo-structure like "Beispiele: - ...".
marked.setOptions({ breaks: true, gfm: true });

export function mdToHtml(text) {
  return text ? marked.parse(String(text)) : '';
}

// Plain-text rendering of markdown for the tex and pdf pipelines, which have
// no HTML renderer. Strips inline markup, turns bullet lines into dashes,
// keeps line breaks. Deliberately a minimal subset, not a full parser.
export function mdToPlain(text) {
  if (!text) return '';
  return String(text)
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1 ($2)')
    .replace(/^\s{0,3}[-*]\s+/gm, '- ')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1$2')
    .replace(/`([^`]+)`/g, '$1')
    .trim();
}

// Builds the display line for phase and level tags.
export function fmtMeta(item) {
  const parts = [];
  if (item.phase && item.phase.length) {
    parts.push('Phase: ' + item.phase.join(', '));
  }
  const level = item.level || {};
  for (const key of LEVEL_ORDER) {
    if (level[key]) {
      parts.push(LEVEL_LABELS[key] + ': ' + (LEVEL_VALUES[level[key]] || level[key]));
    }
  }
  return parts.join(' · ');
}

// Authors are { givenName, familyName } objects, already sorted by family
// name in the content model. Display joins both parts with a space.
export function formatAuthor(author) {
  return [author.givenName, author.familyName].filter(Boolean).join(' ');
}

export function formatAuthors(authors) {
  return (authors || []).map(formatAuthor).join(', ');
}

// Counts work packages across all chapters and sections.
export function countItems(doc) {
  return doc.chapters.reduce(function (total, chapter) {
    return total + chapter.sections.reduce(function (sum, section) {
      return sum + section.items.length;
    }, 0);
  }, 0);
}

export function escHtml(value) {
  return String(value).replace(/[&<>"]/g, function (char) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[char];
  });
}
