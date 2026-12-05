// Admin entry point for the Sveltia CMS page, loaded as an ES module.
//
// Everything is local: Sveltia comes from the npm package (served at
// ./sveltia/ by the adminVendor plugin in vite.config.js), js-yaml from the
// js-yaml package (./js-yaml.mjs). The npm build does not auto-initialize, so
// this file registers the customizations first and calls init() itself, which
// also removes any race between registration and config loading. The only
// remaining CDN use is an optional fetch of the config schema for validation.
//
// Customizations (both public Sveltia APIs):
// - Field type `item-details`: one group control for personal, material, do,
//   dont and examples. It reads the entry's `kind` from the live `entry` prop
//   and renders the five lists only for items, because Sveltia has no
//   conditional field display.
// - File format `document-md`: packs those five top-level frontmatter keys
//   into the group on load and spreads them back on save, so the files on disk
//   stay flat (see document-format.js).

import CMS from './sveltia/index.js';
import { fromFile, toFile } from './document-format.js';

CMS.registerCustomFormat('document-md', 'md', { fromFile, toFile });

// ---------------------------------------------------------------------------
// item-details field type
// ---------------------------------------------------------------------------

const LISTS = [
  { key: 'personal', label: 'Personal', singular: 'Person' },
  { key: 'material', label: 'Material', singular: 'Material' },
  { key: 'do', label: 'Do', singular: 'Punkt' },
  { key: 'dont', label: 'Do NOT', singular: 'Punkt' },
  { key: 'examples', label: 'Beispiele', singular: 'Beispiel' },
];

// Entries may hold single-subfield objects instead of plain strings.
// Flatten them so editing never loses text, mirroring stringList() in
// src/content.js.
function toText(item) {
  if (item === null || item === undefined) return '';
  if (typeof item === 'object') {
    return String(item.value !== undefined ? item.value : Object.values(item)[0] ?? '');
  }
  return String(item);
}

function itemsOf(value, key) {
  return Array.isArray(value && value[key]) ? value[key].map(toText) : [];
}

const inputStyle =
  'flex: 1; min-width: 0; padding: .4rem .5rem; font-size: 1rem; border: 1px solid #bbb; border-radius: 4px';
const buttonStyle =
  'padding: .2rem .45rem; font-size: .9rem; border: 1px solid #bbb; border-radius: 4px; background: #fff; cursor: pointer';
const addButtonStyle = 'padding: .3rem .6rem; font-size: .9rem; cursor: pointer';

const ItemDetailsControl = ({ entry, value, onChange }) => {
  const kind = entry && entry.getIn ? entry.getIn(['data', 'kind']) : undefined;

  if (kind !== 'item') {
    return html`
      <p style="margin: 0; color: #888; font-size: .9rem">
        Diese Angaben gelten nur für Arbeitspakete.
      </p>
    `;
  }

  // Write a new value where only the given list changed; other keys keep
  // their raw stored content.
  const setList = (key, items) => {
    const next = Object.assign({}, value || {});
    next[key] = items;
    onChange(next);
  };

  const renderRow = (key, items, index) => {
    const setText = (text) => {
      const next = items.slice();
      next[index] = text;
      setList(key, next);
    };
    const remove = () => setList(key, items.filter((_, i) => i !== index));
    const swap = (other) => {
      if (other < 0 || other >= items.length) return;
      const next = items.slice();
      const tmp = next[index];
      next[index] = next[other];
      next[other] = tmp;
      setList(key, next);
    };

    return html`
      <div key=${index} style="display: flex; gap: .35rem; margin-bottom: .35rem">
        <input
          style=${inputStyle}
          type="text"
          value=${items[index]}
          onChange=${(event) => setText(event.target.value)}
          onBlur=${() => {
            const cleaned = items.filter((text) => text !== '');
            if (cleaned.length !== items.length) setList(key, cleaned);
          }}
        />
        <button type="button" style=${buttonStyle} title="Nach oben" disabled=${index === 0}
          onClick=${() => swap(index - 1)}>↑</button>
        <button type="button" style=${buttonStyle} title="Nach unten" disabled=${index === items.length - 1}
          onClick=${() => swap(index + 1)}>↓</button>
        <button type="button" style=${buttonStyle} title="Entfernen"
          onClick=${remove}>✕</button>
      </div>
    `;
  };

  const renderList = ({ key, label, singular }) => {
    const items = itemsOf(value, key);
    return html`
      <div>
        <p style="margin: 0 0 .35rem; font-weight: 600">${label}</p>
        ${items.map((item, index) => renderRow(key, items, index))}
        <button
          type="button"
          style=${addButtonStyle}
          onClick=${() => setList(key, items.concat(''))}
        >+ ${singular} hinzufügen</button>
      </div>
    `;
  };

  return html`<div style="display: grid; gap: 1.25rem">${LISTS.map(renderList)}</div>`;
};

const ItemDetailsPreview = ({ value }) => {
  const rows = LISTS.map(({ key, label }) => ({
    key,
    label,
    items: itemsOf(value, key).filter((text) => text !== ''),
  })).filter((row) => row.items.length);

  if (!rows.length) return null;

  return html`
    <div>
      ${rows.map((row) => html`
        <section key=${row.key} style="margin: 0 0 .75rem">
          <h4 style="margin: 0 0 .25rem">${row.label}</h4>
          <ul style="margin: 0; padding-left: 1.25rem">
            ${row.items.map((item, index) => html`<li key=${index}>${item}</li>`)}
          </ul>
        </section>
      `)}
    </div>
  `;
};

CMS.registerFieldType({
  name: 'item-details',
  controlComponent: ItemDetailsControl,
  previewComponent: ItemDetailsPreview,
});

CMS.init();
