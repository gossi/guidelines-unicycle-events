import { load } from 'js-yaml';

// Assembles the per-file content model back into the document shape the app
// consumes. Input is a map of repo path to file text, which lets this module
// run both in the browser (via import.meta.glob) and in node (checks).
//
// Layout: one tree per locale under document/, a single nested collection
// (subfolders: false), so every entry is a plain <name>.md file and folder
// depth is the level. The kind field only labels the level for the profile
// relation filters; parsing keys off depth.
//   content/<locale>/document/<chapter>.md                 chapter
//   content/<locale>/document/<chapter>/<section>.md       section
//   content/<locale>/document/<chapter>/<section>/<id>.md  item
//   content/<locale>/document/meta.yaml                    doc title/authors/abstract
//   content/<locale>/profiles/<id>.md                      profile
//
// Entries are keyed by their path below document/, matching Sveltia's path
// slugs, so ids may repeat across parents. Translated fields live per locale.
// Structural fields (order, phase, level, profile relations) are duplicated
// into every locale file by Sveltia. Missing locale files or empty fields fall
// back to the fallback locale, so partial translations render.

const DOC_RE = /^content\/([^/]+)\/document\/(.+)\.md$/;
const META_RE = /^content\/([^/]+)\/document\/meta\.yaml$/;
const PROFILE_RE = /^content\/([^/]+)\/profiles\/([^/]+)\.md$/;

export function createContentSource(files, options) {
  const fallbackLocale = (options && options.fallbackLocale) || 'de';
  const entries = parseAll(files); // locale -> type -> key -> entry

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
  const put = function (locale, type, key, entry) {
    if (!entries[locale]) entries[locale] = {};
    const byType = entries[locale];
    if (!byType[type]) byType[type] = {};
    byType[type][key] = entry;
  };

  for (const path of Object.keys(files)) {
    const text = files[path];

    let m = DOC_RE.exec(path);
    if (m) {
      const [, locale, rest] = m;
      const segments = rest.split('/');
      const entry = parseMarkdown(text, segments[segments.length - 1]);
      if (segments.length === 1) {
        put(locale, 'chapters', entry.id, entry);
      } else if (segments.length === 2) {
        entry.chapter = segments[0];
        put(locale, 'sections', rest, entry);
      } else if (segments.length === 3) {
        entry.chapter = segments[0];
        entry.section = segments[1];
        put(locale, 'items', rest, entry);
      }
      // Deeper files are not part of the model
      continue;
    }

    m = META_RE.exec(path);
    if (m) {
      const [, locale] = m;
      if (!entries[locale]) entries[locale] = {};
      entries[locale].meta = load(text) || {};
      continue;
    }

    m = PROFILE_RE.exec(path);
    if (m) {
      const [, locale, id] = m;
      put(locale, 'profiles', id, parseMarkdown(text, id));
    }
  }
  return entries;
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
  const items = set.items || {};

  const chapters = sortedIds(set.chapters || {}).map(function (chapterId) {
    const chapter = set.chapters[chapterId];
    const chapterSections = Object.keys(sections)
      .filter(function (key) {
        // Direct children of this chapter: "<chapter>/<section>"
        return sections[key].chapter === chapterId && key.split('/').length === 2;
      })
      .sort(function (a, b) {
        return orderValue(sections[a]) - orderValue(sections[b]) || a.localeCompare(b);
      })
      .map(function (sectionKey) {
        const section = sections[sectionKey];
        const sectionItems = Object.keys(items)
          .filter(function (key) {
            return key.slice(0, key.lastIndexOf('/')) === sectionKey;
          })
          .sort(function (a, b) {
            return orderValue(items[a]) - orderValue(items[b]) || a.localeCompare(b);
          })
          .map(function (itemKey) {
            return buildItem(items[itemKey]);
          });
        return {
          id: section.id,
          title: section.title,
          text: (section._body || '').trim(),
          items: sectionItems,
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
    authors: authorList(meta.authors),
    abstract: meta.abstract || '',
    chapters: chapters,
  };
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

// Stored as [{ givenName, familyName }], consumed sorted by family name.
function authorList(list) {
  return (list || [])
    .map(function (entry) {
      if (!entry || typeof entry !== 'object') return null;
      return {
        givenName: String(entry.givenName || '').trim(),
        familyName: String(entry.familyName || '').trim(),
      };
    })
    .filter(function (author) { return author !== null && (author.givenName || author.familyName); })
    .sort(function (a, b) {
      return a.familyName.localeCompare(b.familyName) || a.givenName.localeCompare(b.givenName);
    });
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
  return sortedIds(set.profiles || {}).map(function (id) {
    const profile = set.profiles[id];
    return {
      id: profile.id,
      name: profile.name,
      description: profile._body || '',
      selection: {
        chapters: (profile.chapters || []).slice(),
        // Stored as relation path slugs, already in "chapter/section" form
        sections: (profile.sections || []).slice(),
      },
    };
  });
}
