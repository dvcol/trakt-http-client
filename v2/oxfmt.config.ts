import { defineOxfmtConfig } from '@dvcol/lint-config/oxfmt';

// Leave the lockfile, linked tools and reproducible generated artifacts to their owning tools.
export default defineOxfmtConfig({ ignorePatterns: ['pnpm-lock.yaml', '.local/**', 'dist/**', 'src/generated/**', 'contracts/**'] });
