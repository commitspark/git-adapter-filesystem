# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.0.0-beta.5] - 2026-12-14

### Added

- Record field `author` of a commit draft as the author of the commit, so that the person who made a change is recorded
  while the configured Git identity stays the committer

### Changed

- Declare `@commitspark/git-adapter` as peer dependency instead of dependency, so that a project installs a single copy
  shared with the Commitspark GraphQL API and incompatible versions fail at installation

## [2.0.0-beta.4] - 2026-11-26

### Added

- Write field `schema` of a commit draft to the schema file in the same commit as the entries, so that schema and
  entries can be changed together

### Changed

- Read entries and schema of the given commit from the Git object database instead of from the working tree, so that
  any branch, tag or commit can be read, also with a detached HEAD as in pull request checkouts of CI/CD pipelines,
  and so that uncommitted changes are not returned as content of a commit
- Require the `git` binary for all operations instead of falling back to the working tree and to the CI/CD environment
  variables `GITHUB_REF_NAME`, `GITHUB_SHA`, `CI_COMMIT_REF_NAME` and `CI_COMMIT_SHA` without it, so that reads always
  return the state of exactly the requested commit
- Require the working directory to be the top-level folder of the repository and reject path options outside the
  repository when creating the adapter, so that reads and commits use the same paths and a misconfigured path fails
  instead of matching no entries
- Throw `BAD_REPOSITORY_DATA` for a missing schema file and `INTERNAL_ERROR` with the message of git for failures of
  git, e.g. outside a repository, instead of `INTERNAL_ERROR` and `NOT_FOUND` respectively, as required by the adapter
  contract
- Throw `GitAdapterError` with code `BAD_REPOSITORY_DATA` for entry files that contain no YAML mapping instead of a
  `TypeError`, so that the error names the entry and points to the repository
- Resolve a name that is both a branch name and a tag name to the branch instead of to the tag, as required by the
  adapter contract, so that reads and commits through that name use the same branch

### Removed

- Remove the deprecated adapter option `checkedOutCommitHash`, which had no effect

## [2.0.0-beta.3] - 2026-11-11

### Added

- Support commit message bodies, so that commits can explain a change in more detail than the single-line message

### Changed

- Fail a commit with `CONFLICT` if the branch no longer points to `parentSha`, checked atomically with the branch
  update, so that concurrent changes are not overwritten
- Throw `BAD_REQUEST` instead of `INTERNAL_ERROR` for a commit without changes

## [2.0.0-beta.2] - 2026-10-14

### Changed

- Support entry IDs containing `/` as entries in subfolders of the entry folder, ignore hidden files and folders
  (name starting with `.`) and symbolic links in the entry folder, and reject entry IDs that would lead outside of the
  entry folder or through a symbolic link below it with `BAD_REQUEST`
- Validate all entry IDs of a commit before writing any entry file
- Publish separate type declarations for the ESM and CJS builds and reference them per condition in `exports` of
  `package.json`, so that TypeScript projects that import this package from ESM code with `moduleResolution` set to
  `node16` or `nodenext` receive correct types. Type declarations are no longer located in `dist/types`.
- Upgrade to @commitspark/git-adapter 2.0.0-beta.2

## [2.0.0-beta.1] - 2026-09-24

### Changed

- Implement @commitspark/git-adapter interface with `getEntryHashes` and `getEntriesByIds` replacing `getEntries`
  so that callers only need to retrieve changed entries
- Return no entry hashes instead of failing when the entry folder does not exist, consistent with other adapters

### Fixed

- Reject entry IDs with invalid characters in `getEntriesByIds` so that entry retrieval cannot read files outside the
  entry folder

## [1.1.1] - 2026-07-24

### Fixed

- Fix commit failing when commit message contains a colon
- Fix entry retrieval failing when entries folder contains non-`.yaml` files

## [1.1.0] - 2026-07-24

### Added

- Add basic write support

### Changed

- Deprecated `checkedOutCommitHash` adapter option

## [1.0.0] - 2026-02-27

### Changed

- Upgrade to `@commitspark/git-adapter` to 1.0.0

## [0.11.0] - 2026-02-27

### Changed

- Upgrade to `@commitspark/git-adapter` to 0.30.0

## [0.10.1] - 2026-02-19

### Fixed

- Fix incorrect ESM build configuration leading to broken build output

## [0.10.0] - 2025-12-01

### Changed

- Upgrade to `@commitspark/git-adapter` 0.20.0
- Refactor implementation to drop dependency injection pattern
- Upgrade dependencies

## [0.7.1] - 2025-04-16

### Fixed

- Fix incorrect types export

### Changed

- Improve library exports

## [0.7.0] - 2025-04-13

### Changed

- Refactor library packaging to support ESM and CJS
- Clean up dependencies and relax version constraints

## [0.6.0] - 2024-08-30

### Changed

- Upgrade to `@commitspark/git-adapter` 0.13.0
- Update dependencies

## [0.5.0] - 2023-12-12

### Changed

- Add eslint
- Upgrade to `@commitspark/git-adapter` 0.10.0 with new default directories
- Reduce number of files included in NPM package

### Fixed

- Fix build process to include only relevant files

## [0.4.0] - 2023-05-13

### Changed

- Rename organization
- Update `yaml` library to address [security advisory](https://github.com/advisories/GHSA-f9xv-q969-pqx4)

## [0.3.0] - 2023-04-28

### Changed

- Replace constructor use with object literals to prevent polluting DTOs with prototype function
- Update to Git Adapter interface 0.7.0
- Remove dependency injection package to support bundling with webpack & co.

## [0.2.0] - 2022-12-13

### Changed

- Update schema file path and entries folder path repository options to align with other adapters

## [0.1.0] - 2022-11-01

### Added

- Initial release
