# Dr. PD documentation

The [Dr. PD manual](https://ucdevices.com/drpd/docs/) is built with Docusaurus.
Use a checkout of the full repository. The build reads firmware, Python and
hardware files alongside this directory.

## Run the site locally

Install Node.js 20 or newer with npm and Python 3.11 or newer. The Python
reference generator calls `python3` on your PATH. From the repository root, run

```sh
cd docs
npm ci
npm start
```

Run the remaining commands from this directory. The development server serves
the manual at `/` and reloads edited pages automatically. Startup generates
the hardware viewers and checks component references. If you change firmware
commands or Python APIs, regenerate the relevant reference separately.

## Add or edit a page

- Edit the [introduction](docs/intro.mdx) or add an MDX file under the
  appropriate section of [docs/](docs/), such as [how-to/](docs/how-to/).
- The [sidebar](sidebars.ts) follows the directory tree. Use `sidebar_position`
  in page front matter to set the order and `_category_.json` to name and
  position a section.
- Link to other pages with relative MDX paths. Put shared images in
  [static/img/](static/img/) and reference them as `/img/filename.png`.
  Docusaurus supplies the production URL prefix.

## Regenerate the programming references

Edit the source or the generator. The production build overwrites generated
pages in the two `reference/` directories under [programming-guide/](docs/programming-guide/).

| Command | Source |
| --- | --- |
| `npm run generate:scpi` | [SCPI command catalog](../firmware/lib/app/scpi.yaml) and firmware handlers |
| `npm run generate:python-api` | Public definitions and docstrings in [python/t76/](../python/t76/) |

Review the generated changes with `git diff -- docs/programming-guide` and
include relevant reference changes with the source edits.

## Update the hardware viewers

[hardware-viewers.json](hardware-viewers.json) lists the published revisions,
their source paths under [hardware/](../hardware/) and the default revision.
When adding a revision, provide the interactive BOM, root schematic and all
referenced sheets. Update the manifest and run

```sh
npm run generate:ibom
npm run generate:kicanvas
npm run audit:component-refs
```

The first two commands populate `static/internals/ibom/` and
`static/internals/kicanvas/`. Edit the inputs to regenerate those files.
Use [ComponentRef](src/components/ComponentRef.tsx) with an explicit revision
and reference designator in circuit descriptions. See the
[digital control page](docs/internals/operating-principles/digital-control.mdx)
for examples. Check any audit failures against the corresponding schematic.

## Test and build

```sh
node --test scripts/*.test.mjs
npm run typecheck
npm run build
```

The tests cover the Python demo and API generator, hardware viewers and
component-reference audit. The build regenerates both programming references
and hardware viewers, audits component references and checks internal links.
Review `git status` after building for changes to tracked reference pages.

## Production site

The build writes the static site to `build/`. Publish the contents of that
directory together under [ucdevices.com/drpd/docs/](https://ucdevices.com/drpd/docs/).
Keep the HTML, generated assets and hardware viewers from the same build.
The production path is set in [docusaurus.config.ts](docusaurus.config.ts).
Running `npm run build` leaves deployment to the website publishing process.
