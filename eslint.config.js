import path from "node:path"
import { tsConfig, devConfig, getIgnorePatterns } from "@asd14/eslint-config/ts"

const SRC_FILES = ["src/**/*.ts", "docs/media/**/*.ts", "docs/media/**/*.tsx"]
const TEST_FILES = ["src/**/*.test.ts"]
const DEV_FILES = ["eslint.config.js"]

/** @type {import("eslint").Linter.Config[]} */
export default [
  {
    ignores: getIgnorePatterns(path.join(import.meta.dirname, ".gitignore")),
  },
  {
    files: SRC_FILES,
    ...tsConfig,
  },
  {
    files: [...TEST_FILES, ...DEV_FILES],
    ...tsConfig,
    ...devConfig,
    rules: {
      ...tsConfig.rules,
      ...devConfig.rules,

      // The `node:test` runner handles the promises that `describe` and `test` return
      "@typescript-eslint/no-floating-promises": "off",
    },
  },
]
