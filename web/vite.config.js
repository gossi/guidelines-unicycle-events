import { defineConfig } from 'vite';
import { createRequire } from 'node:module';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, resolve } from 'node:path';

// Nach dem Build das fertige Skript in die HTML schreiben, damit dist/index.html
// ohne Server aufgehen kann. Browser laden ES-Module nicht ueber file://.
function inlineEntryScript() {
  let outDir = '';

  return {
    name: 'inline-entry-script',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const file = resolve(outDir, 'index.html');
      let html = readFileSync(file, 'utf8');

      html = html.replace(/<link[^>]*rel="modulepreload"[^>]*>\s*/g, '');

      html = html.replace(
        /<script\b[^>]*\bsrc="([^"]+\.js)"[^>]*>\s*<\/script>/g,
        function (match, src) {
          const path = resolve(outDir, src.replace(/^(\.\/|\/)/, ''));
          const code = readFileSync(path, 'utf8').replaceAll('</script', '<\\/script');
          unlinkSync(path);
          return '<script type="module">\n' + code + '\n</script>';
        },
      );

      writeFileSync(file, html);

      const assets = resolve(outDir, 'assets');
      try {
        if (readdirSync(assets).length === 0) rmSync(assets, { recursive: true });
      } catch {
        // assets gibt es nicht, nichts zu tun
      }
    },
  };
}

// Vite's SPA fallback rewrites extensionless requests like /admin to the root
// index.html before the public folder is consulted, which hides the CMS admin
// in dev and preview. Point both spellings at the real file. Cloudflare Pages
// serves directory indexes natively, so this only affects local servers.
function adminRedirect() {
  return {
    name: 'admin-redirect',
    configureServer(server) {
      server.middlewares.use(redirectAdmin);
    },
    configurePreviewServer(server) {
      server.middlewares.use(redirectAdmin);
    },
  };
}

function redirectAdmin(req, res, next) {
  const path = req.url.split('?')[0].replace(/\/$/, '') || '/';
  if (path === '/admin') {
    res.writeHead(302, { Location: '/admin/index.html' });
    res.end();
    return;
  }
  next();
}

// The admin page runs Sveltia and js-yaml entirely from node_modules instead
// of CDNs: field-types.js is an ES module importing ./sveltia/index.js and
// ./js-yaml.mjs. This plugin serves both paths in dev and preview straight
// from the installed packages, and copies them into dist/admin at build time.
// Versions are then pinned by package.json and the same js-yaml copy feeds
// src/content.js, so the CMS form logic cannot drift from the app parser.
// The plugin also rewrites Sveltia's JSON locale imports into local JS modules
// (see rewriteLocaleImports), without which the unbundled admin cannot load any
// UI translation and toasts "Couldn't load the ... translation".
const nodeRequire = createRequire(import.meta.url);
const sveltiaNpmDir = dirname(nodeRequire.resolve('@sveltia/cms')); // .../npm/index.js
const sveltiaLocalesDir = resolve(sveltiaNpmDir, '..', 'locales');
const jsYamlEsm = resolve(
  dirname(nodeRequire.resolve('js-yaml/package.json')),
  'dist/browser/js-yaml.esm.min.mjs',
);
const SVELTIA_PREFIX = '/admin/sveltia/';
const LOCALES_PREFIX = '/admin/locales/';
const JS_YAML_ASSET = 'js-yaml.mjs';

// Sveltia's npm build loads its UI translations through
// `import(`../locales/<locale>.json`)`, which relies on a bundler turning the
// JSON into an ES module. The admin page is served unbundled, so the plugin
// rewrites those specifiers to `<locale>.js` and ships each one as a module
// that re-exports the package's JSON.
const localeModuleSource = (name) =>
  'export default ' + readFileSync(resolve(sveltiaLocalesDir, name + '.json'), 'utf8') + ';\n';

function rewriteLocaleImports(source) {
  return source.replaceAll(/(\.\.\/locales\/[\w-]+)\.json/g, '$1.js');
}

function adminVendor() {
  let outDir = '';

  return {
    name: 'admin-vendor',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    configureServer(server) {
      server.middlewares.use(serveAdminVendor);
    },
    configurePreviewServer(server) {
      server.middlewares.use(serveAdminVendor);
    },
    closeBundle() {
      // Runs after Vite copies public/, so the files land next to the static
      // admin page no matter the copy order. Source maps are left behind.
      const target = resolve(outDir, 'admin');
      const copied = copyTreeWithoutMaps(sveltiaNpmDir, resolve(target, 'sveltia'));
      const indexFile = resolve(target, 'sveltia', 'index.js');
      writeFileSync(indexFile, rewriteLocaleImports(readFileSync(indexFile, 'utf8')));
      const localesTarget = resolve(target, 'locales');
      mkdirSync(localesTarget, { recursive: true });
      for (const name of readdirSync(sveltiaLocalesDir)) {
        if (!name.endsWith('.json')) continue;
        const locale = name.slice(0, -'.json'.length);
        writeFileSync(resolve(localesTarget, locale + '.js'), localeModuleSource(locale));
      }
      copyFileSync(jsYamlEsm, resolve(target, JS_YAML_ASSET));
      return copied;
    },
  };
}

function serveAdminVendor(req, res, next) {
  const path = req.url.split('?')[0];

  if (path === '/admin/' + JS_YAML_ASSET) {
    res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
    res.end(readFileSync(jsYamlEsm));
    return;
  }

  if (path.startsWith(SVELTIA_PREFIX) && !path.endsWith('.map')) {
    const rel = path.slice(SVELTIA_PREFIX.length);
    // Reject traversal and dotfiles; only files inside the package ship.
    if (!rel || rel.split('/').some((s) => !s || s === '..' || s.startsWith('.'))) {
      res.statusCode = 404;
      res.end();
      return;
    }
    const file = resolve(sveltiaNpmDir, rel);
    if (!file.startsWith(sveltiaNpmDir) || !existsSync(file)) {
      res.statusCode = 404;
      res.end();
      return;
    }
    res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
    res.end(rel === 'index.js' ? rewriteLocaleImports(readFileSync(file, 'utf8')) : readFileSync(file));
    return;
  }

  // Rewritten Sveltia locale imports land here (see rewriteLocaleImports).
  if (path.startsWith(LOCALES_PREFIX) && path.endsWith('.js')) {
    const locale = path.slice(LOCALES_PREFIX.length, -'.js'.length);
    if (!/^[\w-]+$/.test(locale) || !existsSync(resolve(sveltiaLocalesDir, locale + '.json'))) {
      res.statusCode = 404;
      res.end();
      return;
    }
    res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
    res.end(localeModuleSource(locale));
    return;
  }

  next();
}

function copyTreeWithoutMaps(from, to) {
  mkdirSync(to, { recursive: true });
  let count = 0;
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    if (entry.name.endsWith('.map')) continue;
    const src = resolve(from, entry.name);
    if (entry.isDirectory()) {
      count += copyTreeWithoutMaps(src, resolve(to, entry.name));
    } else {
      copyFileSync(src, resolve(to, entry.name));
      count++;
    }
  }
  return count;
}

export default defineConfig({
  base: './',
  build: {
    modulePreload: false,
  },
  plugins: [inlineEntryScript(), adminRedirect(), adminVendor()],
});
