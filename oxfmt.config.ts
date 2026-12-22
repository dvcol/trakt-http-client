import { defineOxfmtConfig } from '@dvcol/lint-config/oxfmt';

// Let pnpm and commit-and-tag-version manage the lockfile and historical changelog. Keep local builds and generated files untouched.
export default defineOxfmtConfig({ ignorePatterns: ['CHANGELOG.md', 'pnpm-lock.yaml', '.local/**', 'dist/**', 'src/generated/**', 'contracts/**'] });
