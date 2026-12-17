import { DEFAULT_FORMAT } from "#self/utils/format.ts"
import { DEFAULT_LEVEL } from "#self/utils/level.ts"

// Read the environment when `buildLogger` runs, not when the module loads, so
// a value set after the import counts, eg. by a `.env` loader

/**
 * Read the default `format` from LOG_FORMAT, or `text` when it is unset or
 * empty. `buildLogger` parses it.
 */
const readDefaultFormat = (): string =>
  process.env["LOG_FORMAT"] || DEFAULT_FORMAT

/**
 * Read the default `level` from LOG_LEVEL, or `info` when it is unset or
 * empty. `buildLogger` parses it.
 */
const readDefaultLevel = (): string => process.env["LOG_LEVEL"] || DEFAULT_LEVEL

export { readDefaultFormat, readDefaultLevel }
