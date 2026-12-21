import { defineOxlintConfig } from '@dvcol/lint-config/oxlint';

export default defineOxlintConfig({
  // Generator output is compared byte for byte and checked by TypeScript. Linked tools are linted at their source.
  ignorePatterns: ['.local/**', 'dist/**', 'src/generated/**', 'contracts/**'],
  overrides: [
    // The generator imports the reviewed contract from the adjacent data directory without copying it.
    { files: ['scripts/generate.ts'], rules: { 'import/no-relative-parent-imports': 'off' } },
    // Unit tests exercise source without requiring a build or a circular package import.
    { files: ['test/**/*.ts'], rules: { 'import/no-relative-parent-imports': 'off' } },
  ],
});
