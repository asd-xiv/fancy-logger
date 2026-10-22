/* eslint-disable @typescript-eslint/no-unnecessary-condition */

/** Entry types this package writes. */
type FancyType = "error" | "warning" | "info" | "success" | "debug"

/** Logger levels that gate which entry types can print. */
type FancyLevel = "error" | "warning" | "info" | "debug"

/** Format of the entries: text or JSON. */
type FancyFormat = "text" | "json"

/** Map each logger level to the entry types it allows. */
const LEVELS_TO_TYPES: Record<FancyLevel, FancyType[]> = {
  error: ["error"],
  warning: ["error", "warning"],
  info: ["error", "warning", "info", "success"],
  debug: ["error", "warning", "info", "success", "debug"],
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

const DEFAULT_FORMAT: FancyFormat = IS_NODE
  ? ((process.env["LOG_FORMAT"] || "text") as FancyFormat)
  : "text"

const DEFAULT_LEVEL: FancyLevel = IS_NODE
  ? ((process.env["LOG_LEVEL"] || "info") as FancyLevel)
  : "info"

/**
 * Tell if `output` can show color. Return false outside Node, or when NO_COLOR
 * is non-empty, CI is non-empty, NODE_ENV contains `production`, or `output` is
 * not a terminal.
 */
const canShowColor = (output: "stderr" | "stdout"): boolean =>
  IS_NODE &&
  !process.env["NO_COLOR"] &&
  !process.env["CI"] &&
  !process.env["NODE_ENV"]?.includes("production") &&
  (process[output].isTTY ?? false)

const canWriteType = (level: FancyLevel, type: FancyType): boolean =>
  LEVELS_TO_TYPES[level].includes(type)

export {
  DEFAULT_LEVEL,
  DEFAULT_FORMAT,
  LEVELS_TO_TYPES,
  TYPES_TO_LABEL,
  canShowColor,
  canWriteType,
}
export type { FancyType, FancyLevel, FancyFormat }
