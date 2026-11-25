// One-off migration from content/data.json + content/profiles.json to the
// per-entry files Sveltia edits. Run with: node scripts/migrate-content.mjs
// Add --dry-run to print the plan without touching the filesystem.
//
// The originals stay in git history. After writing, the script re-assembles
// the new files with src/content.js and compares against the original data,
// only deleting the JSON files once the check passes.

import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dump } from 'js-yaml';
import { createContentSource } from '../src/content.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CONTENT = join(ROOT, 'content');
const DRY_RUN = process.argv.includes('--dry-run');

const original = JSON.parse(readFileSync(join(CONTENT, 'data.json'), 'utf8'));
const profiles = JSON.parse(readFileSync(join(CONTENT, 'profiles.json'), 'utf8'));

const written = [];

function write(relPath, text) {
  written.push(relPath);
  if (DRY_RUN) return;
  const full = join(ROOT, relPath);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, text);
}

function frontmatter(entry) {
  const clean = {};
  for (const key of Object.keys(entry)) {
    const value = entry[key];
    if (value === undefined || value === null) continue;
    if (Array.isArray(value) && value.length === 0) continue;
    clean[key] = value;
  }
  return '---\n' + dump(clean, { lineWidth: -1, quotingType: '"' }) + '---\n';
}

function markdown(entry, body) {
  const head = frontmatter(entry);
  if (!body || !body.trim()) return head;
  return head + '\n' + body.trim() + '\n';
}

// meta singleton
write('content/de/meta.yaml', dump({
  title: original.title,
  version: original.version,
  glossary: original.glossary || [],
}, { lineWidth: -1, quotingType: '"' }));

// parts, sections, items
original.parts.forEach(function (part, partIndex) {
  write('content/de/parts/' + part.id + '.md',
    markdown({ title: part.title, order: partIndex }, part.intro));

  part.sections.forEach(function (section, sectionIndex) {
    write('content/de/sections/' + section.id + '.yaml', dump({
      title: section.title,
      part: part.id,
      order: sectionIndex,
    }, { lineWidth: -1, quotingType: '"' }));

    section.items.forEach(function (item, itemIndex) {
      const levelList = Object.keys(item.level || {}).map(function (key) {
        return { level: key, requirement: item.level[key] };
      });
      const entry = {
        title: item.title,
        section: section.id,
        order: itemIndex,
        phase: item.phase,
        level: levelList,
        personal: item.personal,
        material: item.material,
        do: item.do,
        dont: item['do-not'],
        examples: item.examples,
      };
      write('content/de/items/' + item.id + '.md', markdown(entry, item.description));
    });
  });
});

// profiles. Section keys lose the "part/" prefix; the assembler re-derives it.
profiles.forEach(function (profile, index) {
  const entry = {
    name: profile.name,
    order: index,
    parts: (profile.selection && profile.selection.parts) || [],
    sections: ((profile.selection && profile.selection.sections) || [])
      .map(function (key) { return key.split('/').pop(); }),
  };
  write('content/de/profiles/' + profile.id + '.md', markdown(entry, profile.description));
});

console.log((DRY_RUN ? 'would write ' : 'wrote ') + written.length + ' files.');
if (DRY_RUN) {
  written.forEach(function (p) { console.log('  ' + p); });
  process.exit(0);
}

// Round-trip check: assemble from disk and compare with the original JSON.
const onDisk = {};
for (const locale of readdirSync(CONTENT)) {
  const localeDir = join(CONTENT, locale);
  for (const type of ['parts', 'sections', 'items', 'profiles']) {
    const typeDir = join(localeDir, type);
    let names;
    try {
      names = readdirSync(typeDir);
    } catch {
      continue;
    }
    for (const name of names) {
      onDisk['content/' + locale + '/' + type + '/' + name] =
        readFileSync(join(typeDir, name), 'utf8');
    }
  }
  const metaFile = join(localeDir, 'meta.yaml');
  try {
    onDisk['content/' + locale + '/meta.yaml'] = readFileSync(metaFile, 'utf8');
  } catch {
    // no meta for this locale
  }
}

const source = createContentSource(onDisk);
const assembled = source.getDoc('de');
const assembledProfiles = source.getProfiles('de');

const expected = JSON.parse(JSON.stringify(original));
expected.parts.forEach(function (part) {
  part.sections.forEach(function (section) {
    section.text = '';
    section.items.forEach(function (item) {
      item.dont = item['do-not'];
      delete item['do-not'];
    });
  });
});

const problems = [];
check(assembled, expected, 'doc', problems);
check(assembledProfiles, profiles, 'profiles', problems);

if (problems.length) {
  console.error('Round-trip mismatch, originals kept:');
  problems.slice(0, 20).forEach(function (p) { console.error('  ' + p); });
  process.exit(1);
}

rmSync(join(CONTENT, 'data.json'));
rmSync(join(CONTENT, 'profiles.json'));
console.log('Round-trip identical. Removed content/data.json and content/profiles.json.');

function check(got, want, path, problems) {
  if (got === want) return;
  if (Array.isArray(want)) {
    if (!Array.isArray(got)) {
      problems.push(path + ': expected array, got ' + typeof got);
      return;
    }
    if (got.length !== want.length) {
      problems.push(path + ': expected ' + want.length + ' items, got ' + got.length);
      return;
    }
    want.forEach(function (value, i) { check(got[i], value, path + '[' + i + ']', problems); });
    return;
  }
  if (want && typeof want === 'object') {
    if (!got || typeof got !== 'object') {
      problems.push(path + ': expected object, got ' + typeof got);
      return;
    }
    const keys = new Set(Object.keys(want).concat(Object.keys(got)));
    for (const key of keys) {
      if (key === 'id') continue; // ids are filenames in the new layout
      check(got[key], want[key], path + '.' + key, problems);
    }
    return;
  }
  if (got !== want) {
    problems.push(path + ': expected ' + JSON.stringify(want) + ', got ' + JSON.stringify(got));
  }
}
