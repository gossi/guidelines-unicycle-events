import { load } from 'js-yaml';

// Assembles the per-file content model back into the document shape the app
// consumes. Input is a map of repo path to file text, which lets this module
// run both in the browser (via import.meta.glob) and in node (migration check).
//
// Expected layout, one folder per locale:
//   content/<locale>/meta.yaml           singleton title/version/glossary
//   content/<locale>/chapters/<id>.md    frontmatter + intro as body
//   content/<locale>/sections/<id>.md    frontmatter + optional text as body
//   content/<locale>/items/<id>.md       frontmatter + description as body
//   content/<locale>/profiles/<id>.md    frontmatter + description as body
//
// Translated fields live per locale. Structural fields (relations, order,
// phase, level) are duplicated into every locale file by Sveltia. Missing
// locale files or empty fields fall back to the fallback locale, so partial
// translations still render.

const FILE_RE = /^content\/([^/]+)\/(meta\.yaml|(?:chapters|sections|items|profiles)\/([^/]+)\.(md|yaml))$/;

export function createContentSource(files, options) {
  const fallbackLocale = (options && options.fallbackLocale) || 'de';
  const entries = parseAll(files); // locale -> type -> id -> entry

  const locales = Object.keys(entries).sort();

  return {
    locales: locales,
    hasLocale: function (locale) {
      return Object.prototype.hasOwnProperty.call(entries, locale);
    },
    getDoc: function (locale) {
      return buildDoc(pickEntries(locale, entries, fallbackLocale));
    },
    getProfiles: function (locale) {
      return buildProfiles(pickEntries(locale, entries, fallbackLocale));
    },
  };
}

function parseAll(files) {
  const entries = {};
  for (const path of Object.keys(files)) {
    const parsed = FILE_RE.exec(path);
    if (!parsed) continue;
    const [, locale, kind, slugOrNone, ext] = parsed;
    if (!entries[locale]) entries[locale] = {};
    const byType = entries[locale];

    const text = files[path];
    if (kind === 'meta.yaml') {
      byType.meta = load(text) || {};
      continue;
    }

    const type = kind.split('/')[0];
    const id = slugOrNone;
    if (!byType[type]) byType[type] = {};
    byType[type][id] = ext === 'md' ? parseMarkdown(text, id) : Object.assign(parseYamlDoc(text, id), { id: id });
  }
  return entries;
}

function parseYamlDoc(text, id) {
  const doc = load(text) || {};
  doc.id = id;
  return doc;
}

// Minimal frontmatter reader. Sveltia writes "---" delimited YAML frontmatter
// followed by the markdown body.
function parseMarkdown(text, id) {
  const m = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*\r?\n?/.exec(text);
  const doc = m ? load(m[1]) || {} : load(text) || {};
  const body = m ? text.slice(m[0].length) : '';
  return Object.assign(doc, { id: id, _body: body.trim() });
}

// Resolve the effective entry set for a locale: locale files win, the fallback
// locale fills gaps field by field.
function pickEntries(locale, entries, fallbackLocale) {
  const base = entries[fallbackLocale] || {};
  const own = locale === fallbackLocale ? base : entries[locale] || {};

  const result = { meta: mergeEntries(base.meta || {}, own.meta || {}) };
  for (const type of ['chapters', 'sections', 'items', 'profiles']) {
    const fb = base[type] || {};
    const it = own[type] || {};
    const ids = new Set(Object.keys(fb).concat(Object.keys(it)));
    result[type] = {};
    for (const id of ids) {
      const fallback = fb[id];
      const local = it[id];
      if (!fallback) {
        result[type][id] = local;
      } else if (!local) {
        result[type][id] = fallback;
      } else {
        result[type][id] = mergeEntries(fallback, local);
      }
    }
  }
  return result;
}

function mergeEntries(fallback, local) {
  const merged = Object.assign({}, fallback);
  for (const key of Object.keys(local)) {
    if (!isEmptyValue(local[key])) merged[key] = local[key];
  }
  return merged;
}

function isEmptyValue(value) {
  if (value === undefined || value === null) return true;
  if (value === '') return true;
  if (Array.isArray(value) && value.length === 0) return true;
  return false;
}

function orderValue(entry) {
  return typeof entry.order === 'number' ? entry.order : Number.MAX_SAFE_INTEGER;
}

function sortedIds(byId) {
  return Object.keys(byId).sort(function (a, b) {
    return orderValue(byId[a]) - orderValue(byId[b]) || a.localeCompare(b);
  });
}

function buildDoc(set) {
  const meta = set.meta || {};
  const sections = set.sections || {};

  const chapters = sortedIds(set.chapters || {}).map(function (chapterId) {
    const chapter = set.chapters[chapterId];
    const chapterSections = Object.keys(sections)
      .filter(function (id) {
        return sections[id].chapter === chapterId;
      })
      .sort(function (a, b) {
        return orderValue(sections[a]) - orderValue(sections[b]) || a.localeCompare(b);
      })
      .map(function (sectionId) {
        const section = sections[sectionId];
        const items = Object.keys(set.items || {})
          .filter(function (id) {
            return set.items[id].section === sectionId;
          })
          .sort(function (a, b) {
            return orderValue(set.items[a]) - orderValue(set.items[b]) || a.localeCompare(b);
          })
          .map(function (itemId) {
            return buildItem(set.items[itemId]);
          });
        return {
          id: section.id,
          title: section.title,
          text: (section._body || '').trim(),
          items: items,
        };
      });
    return {
      id: chapter.id,
      title: chapter.title,
      intro: chapter._body || '',
      sections: chapterSections,
    };
  });

  const doc = {
    title: meta.title || '',
    version: meta.version || '',
    chapters: chapters,
  };
  if (Array.isArray(meta.glossary) && meta.glossary.length) {
    doc.glossary = meta.glossary;
  }
  return doc;
}

function buildItem(item) {
  return {
    id: item.id,
    title: item.title,
    phase: item.phase || [],
    level: levelMap(item.level),
    description: item._body || '',
    personal: stringList(item.personal),
    material: stringList(item.material),
    do: stringList(item.do),
    dont: stringList(item.dont),
    examples: stringList(item.examples),
  };
}

// Stored as [{ level: "national", requirement: "required" }], consumed as a map.
function levelMap(list) {
  const map = {};
  (list || []).forEach(function (pair) {
    if (pair && pair.level) map[pair.level] = pair.requirement || 'required';
  });
  return map;
}

// A list field keeps either plain strings or single-subfield objects.
function stringList(list) {
  return (list || []).map(function (value) {
    if (value && typeof value === 'object') {
      return value.value !== undefined ? String(value.value) : String(Object.values(value)[0] ?? '');
    }
    return String(value);
  });
}

function buildProfiles(set) {
  const sections = set.sections || {};
  return sortedIds(set.profiles || {}).map(function (id) {
    const profile = set.profiles[id];
    return {
      id: profile.id,
      name: profile.name,
      description: profile._body || '',
      selection: {
        chapters: (profile.chapters || []).slice(),
        sections: (profile.sections || []).map(function (sectionId) {
          const section = sections[sectionId];
          return section ? section.chapter + '/' + sectionId : sectionId;
        }),
      },
    };
  });
}
