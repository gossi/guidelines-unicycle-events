# Leitfaden Einrad-Freestyle Events

Selection tool for the unicycle freestyle event guidelines. Editors pick parts
and sections (or a ready-made profile) and export the result as LaTeX, PDF, or
a printable web view. Content is managed through Sveltia CMS, a git-based CMS,
and lives as plain files in this repository.

## Content model

One file per entry, one folder per locale. The filename (without extension) is
the id. Ids are shared across locales because the folder path carries the
locale, not the filename.

    content/
      de/
        meta.yaml              doc title, version, glossary
        parts/<id>.md          title + order in frontmatter, intro as markdown body
        sections/<id>.yaml     title, part (relation), order
        items/<id>.md          title, section (relation), phase, level, order in
                               frontmatter, lists (personal, material, do, dont,
                               examples), Kurzbeschreibung as markdown body
        profiles/<id>.md       name, parts + sections (relations), order in
                               frontmatter, description as markdown body
      en/                      same layout, created entry by entry while translating

Rules:

- `src/content.js` assembles these files back into the document shape the app
  uses. Nothing else reads the files directly.
- Structural fields (`part`, `section`, `order`, `phase`, `level`, profile
  relations) are marked `i18n: duplicate` in the CMS config, so every locale
  file carries the same values.
- Prose fields are translated. Until a translation exists, the app falls back
  to the German entry, field by field. A locale only appears in the site's
  language switcher once its first file exists.
- An item's `level` is stored as a list of `level`/`requirement` pairs (both
  enums) and assembled into the familiar map, for example
  `{ "national": "required" }`.
- Ordering is an explicit `order` number field on parts, sections, items, and
  profiles. Give new entries an order value; plain integers are enough.
- Keep ids stable once profiles reference them. Changing an id means updating
  the profiles that list it.

## Editing

The admin UI is served with the site at `/admin/`. It runs entirely in the
browser against the GitHub repository. There is no CMS server or database.

Workflow (editorial, configured via `publish_mode: editorial_workflow`):

1. Save creates a branch `cms/<collection>/<id>` plus a draft pull request.
   Nothing reaches `main` on save.
2. The workflow board moves the entry through Draft, In Review, and Ready.
   Marking Ready approves the PR.
3. Publish merges the PR and deletes the branch. Cloudflare Pages rebuilds.
4. Discard closes the PR without merging.

Translation: open an entry, switch the locale in the top-right corner, and
choose to create the missing translation. Sveltia pre-fills it from German so
you only edit what differs.

Local test without touching GitHub: run `pnpm dev`, open
`http://localhost:5173/admin/`, and pick the local workflow (Chromium only).
It reads and writes the checkout through the File System Access API.

Validate the CMS config after changing it:

    pnpm run validate:cms

## One-time setup

The config in `public/admin/config.yml` assumes GitHub + Cloudflare. To make
it live:

1. Repository: `gossi/guidelines-unicycle-events` on GitHub. Protect `main`
   with required pull request reviews, so only published entries get in.
2. OAuth: create a GitHub OAuth App whose callback URL points at the Sveltia
   auth Worker. Deploy the Worker from
   [sveltia/sveltia-cms-auth](https://github.com/sveltia/sveltia-cms-auth):
   clone it, fill in the client id/secret, then `npx wrangler deploy`. Put the
   Worker URL into the config as `backend.base_url`. Editors who prefer a
   personal access token can sign in without the Worker.
3. Cloudflare Pages: create a project for this repo with build command
   `pnpm build` and output directory `dist`. Branch previews (the default
   `https://<branch>.<project>.pages.dev`) give every draft PR a preview URL,
   which Sveltia links from the entry because of `preview_context:
   Cloudflare Pages`. Set `site_url` in the config to the production URL once
   it exists.
4. Optional team features (user roles, comments, real-time co-editing) come
   from Sveltia CMS Additions, which you also host on Cloudflare yourself. See
   the [Additions guide](https://sveltiacms.app/docs/additions).

## Development

    pnpm install
    pnpm dev        # site at /, admin at /admin/
    pnpm build      # output in dist/

`scripts/migrate-content.mjs` was the one-off split of the original two JSON
files into the layout above. Keep it for reference.
