# Trakt v2

- Keep this preview isolated from the root v1 package. Do not migrate extension callers or publish packages.
- Run commands in `v2/` using the pinned Node and pnpm versions. Author scripts, fixtures and tests in TypeScript. Keep package scripts focused on one task and let Turbo order CI dependencies.
- Keep generated code private to the client. Update the reviewed snapshot with `pnpm run update:contract`. Preserve the aliases in `scripts/operations.ts` when routes change. Never hand-edit generated files.
- Keep credentials in the caller's store. Use intercepted requests and synthetic tokens in tests. Verify the public tarball in a separate consumer. Keep user activity and title data separate in the application.
- Prefer async/await and keep checks for unhandled promises. Reproduce rule conflicts before changing a preset. Explain each disabled rule, disabled fix and override beside the setting with the concrete conflict, preferred practice and intended scope.
- Verify affected tasks with `pnpm exec turbo run`. For changes to the contract, run `pnpm run check:generated` and review the API diff.
