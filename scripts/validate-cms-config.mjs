// Validates public/admin/config.yml against the Sveltia CMS JSON schema.
// Usage: node scripts/validate-cms-config.mjs
// The schema is fetched once and cached in .cache/sveltia-cms-schema.json.

import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'js-yaml';
import Ajv from 'ajv';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CONFIG = join(ROOT, 'public/admin/config.yml');
const SCHEMA_URL = 'https://unpkg.com/@sveltia/cms/schema/sveltia-cms.json';
const CACHE = join(ROOT, '.cache/sveltia-cms-schema.json');

const schema = await getSchema();
const config = load(readFileSync(CONFIG, 'utf8'));

const ajv = new Ajv({ allErrors: true, strict: false, validateFormats: false });
const validate = ajv.compile(schema);

if (validate(config)) {
  console.log('CMS config valid:', CONFIG);
} else {
  console.error('CMS config invalid:');
  for (const error of validate.errors) {
    console.error('  ' + error.instancePath + ' ' + error.message);
  }
  process.exit(1);
}

async function getSchema() {
  if (existsSync(CACHE)) {
    return JSON.parse(readFileSync(CACHE, 'utf8'));
  }
  const response = await fetch(SCHEMA_URL);
  if (!response.ok) {
    throw new Error('Could not fetch schema: ' + response.status);
  }
  const text = await response.text();
  mkdirSync(dirname(CACHE), { recursive: true });
  writeFileSync(CACHE, text);
  return JSON.parse(text);
}
