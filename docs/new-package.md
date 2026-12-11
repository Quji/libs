# New library

A library lives in `packages/<name>/` and is published as `@quji-libs/<name>`.

## package.json

- `name` is `@quji-libs/<name>`; `version` starts at `0.1.0`.
- `"type": "module"`: packages are ESM only.
- `exports` points to the built `dist/index.js` and `dist/index.d.ts`;
  `files` publishes only `dist`.
- The `build` script removes `dist` first, then runs `tsc`: `tsc` keeps the
  output of deleted sources, and it would be published. The `typecheck` script
  is `tsc --noEmit`. The root `pnpm build` and `pnpm typecheck` run these
  scripts in every package.

## tsconfig.json

Extends the root `tsconfig.base.json` and sets only the paths: sources in
`src`, output in `dist`.

The base config leaves out the DOM types. A package that uses Node's APIs adds
`"types": ["node"]`, with `@types/node` of the root's Node version as a dev
dependency, and the root's `engines` to its `package.json`.

## Code

`src/index.ts` is the package's public API. Write the `.js` extension in
relative imports (`./x.js`): ESM in Node requires it.

## Dependencies

Add them to the package itself, not to the root:
`pnpm --filter @quji-libs/<name> add <dependency>`. Root dev dependencies are
not installed for consumers. A dependency on another package of this repo is
`workspace:^`; pnpm replaces it with the real version on publish.
