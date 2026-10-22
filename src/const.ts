/* eslint-disable @typescript-eslint/no-unnecessary-condition */

/** Entry types this package writes. */
type FancyType = "error" | "warning" | "info" | "success" | "debug"

/** Logger levels. Each one picks the entry types the logger writes. */
type FancyLevel = "error" | "warning" | "info" | "debug"

/** Format of the entries: text or JSON. */
type FancyFormat = "text" | "json"

/**
 * Map each logger level to the entry types it allows.
 * `success` has no level, so it is not in the map. `canWriteType` writes it
 * at every level.
 */
const LEVELS_TO_TYPES: Record<FancyLevel, FancyType[]> = {
  error: ["error"],
  warning: ["error", "warning"],
  info: ["error", "warning", "info"],
  debug: ["error", "warning", "info", "debug"],
}

/** Short label per entry type. */
const TYPES_TO_LABEL: Record<FancyType, string> = {
  error: "ERR",
  warning: "WRN",
  info: "INF",
  success: "SUC",
  debug: "DBG",
}

const IS_NODE =
  typeof process !== "undefined" && process.versions?.node !== undefined

// Raw names, `buildLogger` parses them
const DEFAULT_FORMAT: string = IS_NODE
  ? process.env["LOG_FORMAT"] || "text"
  : "text"

const DEFAULT_LEVEL: string = IS_NODE
  ? process.env["LOG_LEVEL"] || "info"
  : "info"

/**
 * Each level name and short form, as `_level_rank` in the `lib.sh` of
 * `@asd14/posix-utils` reads them. Keep the two lists in sync.
 */
const LEVEL_NAMES = new Map<string, FancyLevel>([
  ["error", "error"],
  ["err", "error"],
  ["warning", "warning"],
  ["warn", "warning"],
  ["wrn", "warning"],
  ["info", "info"],
  ["inf", "info"],
  ["debug", "debug"],
  ["dbg", "debug"],
])

const isFormat = (input: string): input is FancyFormat =>
  input === "text" || input === "json"

/**
 * Read a level name or its short form, in any case, eg. `WRN` as `warning`.
 *
 * @throws When the name is not a level
 */
const parseLevel = (input: string): FancyLevel => {
  const level = LEVEL_NAMES.get(input.toLowerCase())

  if (level === undefined) {
    throw new Error(
      `Unknown log level "${input}". Use error, warning, info or debug`
    )
  }

  return level
}

/**
 * Read a format name in any case.
 *
 * @throws When the name is not a format
 */
const parseFormat = (input: string): FancyFormat => {
  const format = input.toLowerCase()

  if (!isFormat(format)) {
    throw new Error(`Unknown format "${input}". Use text or json`)
  }

  return format
}

/**
 * Tell if stderr, where the Node logger writes, can show color. Return false
 * outside Node, or when NO_COLOR is non-empty, CI is non-empty, NODE_ENV
 * contains `production`, or stderr is not a terminal.
 */
const canShowColor = (): boolean =>
  IS_NODE &&
  !process.env["NO_COLOR"] &&
  !process.env["CI"] &&
  !process.env["NODE_ENV"]?.includes("production") &&
  (process.stderr.isTTY ?? false)

/**
 * Tell if stderr can show an animation: stderr is a terminal, TERM is not
 * `dumb` and CI is not set.
 * The same check as `yocto-spinner`, so it never falls back to one line per
 * update. NO_COLOR turns off color, not the animation.
 */
const canShowAnimation = (): boolean =>
  IS_NODE &&
  (process.stderr.isTTY ?? false) &&
  process.env["TERM"] !== "dumb" &&
  !("CI" in process.env)

const canWriteType = (level: FancyLevel, type: FancyType): boolean =>
  type === "success" || LEVELS_TO_TYPES[level].includes(type)

export {
  DEFAULT_LEVEL,
  DEFAULT_FORMAT,
  LEVELS_TO_TYPES,
  TYPES_TO_LABEL,
  canShowAnimation,
  canShowColor,
  canWriteType,
  parseFormat,
  parseLevel,
}
export type { FancyType, FancyLevel, FancyFormat }
