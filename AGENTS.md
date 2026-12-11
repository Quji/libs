# quji-libs

Monorepo of TypeScript libraries published to npm one by one as
`@quji-libs/<name>` from `packages/<name>/`. See docs/new-package.md for how a
package is set up and README.md for the release flow.

## Rules

- Each package declares every runtime dependency in its own `package.json`
  (`pnpm --filter @quji-libs/<name> add …`). The root `package.json` holds
  only shared dev tools: they are not installed for consumers.
- A package depending on another one of this repo uses `workspace:^`.
- Packages are ESM only, built by `tsc` from the shared `tsconfig.base.json`.

## Checks

Run `pnpm format`, `pnpm typecheck` and `pnpm build` before committing.

## Commits

Commit messages use [gitmoji](https://gitmoji.dev): `<gitmoji> <scope>: <Summary>`.
The scope is the package directory name, e.g. `✨ dates: Add parseIso`. Omit
the scope for root-only changes.
