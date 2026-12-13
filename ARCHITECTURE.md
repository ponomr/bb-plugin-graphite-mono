# Graphite Mono

Arrows point to inputs. BB loads the declared stylesheets directly.

```mermaid
flowchart LR
  BB --> P[package.json]
  P --> S[server.ts]
  P --> G[Graphite CSS]
  P --> M[Matrix CSS]
  G --> B[build-themes.mjs]
  M --> B
  B --> C[common.css]
  B --> A[palette-graphite.css]
  B --> D[palette-matrix.css]
  B --> F[fonts/manifest.json]
  F --> W[Six WOFF2 subsets]
  T[themes.test.mjs] --> P
  T --> B
```

| Owner | Responsibility and dependencies |
|---|---|
| package.json | BB IDs, CSS paths, icons, packaged screenshots and notices. npm uses the lockfile, TypeScript uses tsconfig and BB builds dist from the server entry. |
| server.ts | Required no-op factory without imports. Removing this single entry point breaks BB loading. |
| scripts/build-themes.mjs | Node fs, path and url resolve local sources, embed the font manifest in order, then write or check each CSS file. |
| src/common.css | Shared typography and layout. Each palette supplies its own light and dark colours for BB. |
| themes/ | Generated Graphite and Matrix outputs pair common rules with the corresponding palette. No network font dependency. |
| tests/themes.test.mjs | Node test and assert inspect declared assets. CLI cases use child processes in temporary copies. |

Static inspection of imports, stylesheet references and build inputs found no cycles or layer bypasses.
Check mode compares outputs without using them as generation inputs. The repeated font data is required for self-contained themes.

## Priorities

`git log --no-merges --format= --name-only 2f1a96f` shows two changes each to common CSS,
both palettes, both outputs and package.json. The builder and manifest changed once each.
With little history, rank tied items by how many outputs they affect and the risk of silent drift.

1. Repeated common rule assembly affects both palettes and whitespace.
2. Repeated parsing of the opening import risks changing statement order.
3. Three copies of each output path can diverge between writes and diagnostics.
4. Check mode counts stale files but only uses a boolean failure status.
5. Font embedding explicitly converts a buffer despite Node's base64 read option.

## Verification

All five regression cases passed against the original builder before edits.
Run `npm ci`, `npm run check:themes`, `npm run typecheck`, `npm run build`,
`node --test tests/themes.test.mjs`, then `npm run themes` and compare both outputs with the baseline.
The largest tracked text is themes/graphite-mono-matrix.css throughout.
The SDK dependency on cross-spawn has an npm audit finding. Dependency upgrades are outside this refactor.

| Step | Passing tests | Largest text in lines | Above 500 | Static cycles | CSS vs baseline |
|---|---:|---:|---:|---:|---|
| 2f1a96f | 0 | 393 | 0 | 0 | Reference |
| Read font subsets as base64 | 1 | 393 | 0 | 0 | Identical |
| Set failure status without counting stale themes | 2 | 393 | 0 | 0 | Identical |
| Use one theme path for writes and diagnostics | 3 | 393 | 0 | 0 | Identical |
| Parse the shared import once per build | 4 | 393 | 0 | 0 | Identical |
| Assemble common CSS once for both palettes | 5 | 393 | 0 | 0 | Identical |
