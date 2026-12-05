// The document-md file format, shared by the CMS admin and the node checks.
//
// Sveltia field layout and file layout need not match: fromFile packs the
// five item-only keys (personal, material, do, dont, examples) into the
// item_fields group the form edits, toFile spreads them back. Files on disk
// keep the exact flat shape; the group only exists inside the CMS. Round-trips
// byte-for-byte over the whole corpus (checked in CI-less runs, see
// public/admin/field-types.js header).
//
// Loaded by the browser as a static module: js-yaml is served at
// ./js-yaml.mjs by the adminVendor plugin in vite.config.js (from
// node_modules), not from a CDN.

import { dump, load } from './js-yaml.mjs';

export const ITEM_KEYS = ['personal', 'material', 'do', 'dont', 'examples'];

const FRONTMATTER_RE = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*\r?\n?/;

export function fromFile(text) {
  const m = FRONTMATTER_RE.exec(text);
  if (!m) return { body: text.trim() };

  const data = load(m[1]) || {};
  const group = {};
  let packed = false;
  for (const key of ITEM_KEYS) {
    if (data[key] !== undefined) {
      group[key] = data[key];
      delete data[key];
      packed = true;
    }
  }
  if (packed) data.item_fields = group;
  data.body = text.slice(m[0].length).trim();
  return data;
}

export function toFile(data) {
  // Write the object in the field order of the draft: the item_fields group
  // sits where its field is configured (after level), so spreading it there
  // restores the original key order.
  const out = {};
  for (const [key, value] of Object.entries(data)) {
    if (key === 'body' || value === undefined) continue;
    if (key === 'item_fields') {
      for (const [k, v] of Object.entries(value || {})) {
        if (v !== undefined) out[k] = v;
      }
    } else {
      out[key] = value;
    }
  }

  const body = typeof data.body === 'string' ? data.body.trim() : '';
  const front = dump(out, { lineWidth: -1, noRefs: true });
  return '---\n' + front + '---\n' + (body ? '\n' + body + '\n' : '');
}
