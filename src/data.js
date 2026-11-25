import { createContentSource } from './content.js';

// All content files are bundled at build time as raw text. The keys come out
// relative to this module, so normalize them to repo paths for the assembler.
const files = import.meta.glob('../content/**/*.{md,yaml}', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const byRepoPath = {};
for (const [path, text] of Object.entries(files)) {
  byRepoPath[path.replace(/^\.\.\//, '')] = text;
}

export const content = createContentSource(byRepoPath, { fallbackLocale: 'de' });
