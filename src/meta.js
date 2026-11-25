const LEVEL_LABELS = { state: 'Land', regional: 'Regional', national: 'National' };
const LEVEL_ORDER = ['state', 'regional', 'national'];
const LEVEL_VALUES = { required: 'Pflicht', recommended: 'Empfohlen' };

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

// Counts work packages across all parts and sections.
export function countItems(doc) {
  return doc.parts.reduce(function (total, part) {
    return total + part.sections.reduce(function (sum, section) {
      return sum + section.items.length;
    }, 0);
  }, 0);
}

export function escHtml(value) {
  return String(value).replace(/[&<>"]/g, function (char) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[char];
  });
}
