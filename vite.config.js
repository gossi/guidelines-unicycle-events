import { defineConfig } from 'vite';
import { readdirSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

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

export default defineConfig({
  base: './',
  build: {
    modulePreload: false,
  },
  plugins: [inlineEntryScript(), adminRedirect()],
});
