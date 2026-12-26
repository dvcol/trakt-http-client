# Trakt HTTP client

- Maintain one root package. Version 2 intentionally breaks the old API. Do not migrate extension callers or publish packages without an explicit request.
- Run commands at the repository root using the pinned Node and pnpm versions. Keep installs frozen unless dependencies change. Author scripts, fixtures and tests in TypeScript. Keep package scripts focused on one task and let Turbo order CI dependencies.
- Keep the generated module internal to the package. Run `pnpm run update:contract` then `pnpm run generate`. Review and commit `contracts/trakt.json` and `src/generated/api.ts` together. Derive method names from the first tag and operation ID. Keep `scripts/operations.ts` for compatibility exceptions such as the published history group. Review generated names when tags or IDs change and preserve the public API across path moves. Never hand-edit generated files.
- Keep credentials in the caller's store. Use intercepted requests and synthetic tokens in tests. Verify the public tarball in a separate consumer. Keep user activity and title data separate in the application.
- Prefer async/await and keep checks for unhandled promises. Reproduce rule conflicts before changing a preset. Explain each disabled rule, disabled fix and override beside the setting with the concrete conflict, preferred practice and intended scope.
- Run affected pnpm tasks locally and let Turbo order CI tasks. Use `pnpm run check:generated` for contract changes and review the API diff. Validate workflow edits with actionlint. Keep public action versions tagged.
- Write consumer fixtures as TypeScript. Test the tarball in a fresh project without the editor's local type mappings. Do not bypass checks with text file extensions.
