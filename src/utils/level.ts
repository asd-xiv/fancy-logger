/** Entry types this package writes. */
type FancyType = "error" | "warn" | "info" | "success" | "debug"

/** Logger levels. Each one picks the entry types the logger writes. */
type FancyLevel = "error" | "warn" | "info" | "debug"

/** The level of a logger when nothing sets one. */
const DEFAULT_LEVEL: FancyLevel = "info"

/**
 * Map each logger level to the entry types it allows.
 * `success` has no level, so it is not in the map. `canWriteType` allows it
 * at every level.
 */
const LEVELS_TO_TYPES: Record<FancyLevel, FancyType[]> = {
  error: ["error"],
  warn: ["error", "warn"],
  info: ["error", "warn", "info"],
  debug: ["error", "warn", "info", "debug"],
}

/** Short label per entry type. */
const TYPES_TO_LABEL: Record<FancyType, string> = {
  error: "ERR",
  warn: "WRN",
  info: "INF",
  success: "SUC",
  debug: "DBG",
}

/**
 * Each level name and short form, as `_level_rank` in the `lib.sh` of
 * `@asd14/posix-utils` reads them. Keep the two lists in sync.
 */
const NAMES_TO_LEVEL = new Map<string, FancyLevel>([
  ["error", "error"],
  ["err", "error"],
  ["warn", "warn"],
  ["warning", "warn"],
  ["wrn", "warn"],
  ["info", "info"],
  ["inf", "info"],
  ["debug", "debug"],
  ["dbg", "debug"],
])

/**
 * Read a level name or its other form, in any case, eg. `WRN` and `warning` as
 * `warn`.
 *
 * @throws When the input is not a level name or a short form
 */
const parseLevel = (input: string): FancyLevel => {
  const level = NAMES_TO_LEVEL.get(input.toLowerCase())

  if (level === undefined) {
    throw new Error(
      `Unknown log level "${input}". Use error, warn, info or debug`
    )
  }

  return level
}

const canWriteType = (level: FancyLevel, type: FancyType): boolean =>
  type === "success" || LEVELS_TO_TYPES[level].includes(type)

export { DEFAULT_LEVEL, TYPES_TO_LABEL, canWriteType, parseLevel }
export type { FancyType, FancyLevel }
