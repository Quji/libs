# quji-libs

A monorepo of TypeScript libraries for other projects. Each library is a
separate npm package `@quji-libs/<name>` with its own dependencies and version,
so a project installs only the ones it needs:

```bash
pnpm add @quji-libs/<name>
```

Packages are published as ESM only, with type declarations (`.d.ts`).

## Commands

| Command             | What it does                          |
| ------------------- | ------------------------------------- |
| `pnpm build`        | builds every package into its `dist/` |
| `pnpm typecheck`    | type-checks every package             |
| `pnpm format`       | formats the whole repository (oxfmt)  |
| `pnpm format:check` | checks formatting                     |
| `pnpm release`      | builds and publishes packages to npm  |

## New library

How a package is set up: [docs/new-package.md](docs/new-package.md).

## Release

1. Bump the version of each changed package: `pnpm version patch` (or `minor`,
   `major`) in its folder, and commit.
2. `pnpm release` on `main` with a clean working tree publishes the packages
   whose versions are not yet in npm; the others are skipped.
