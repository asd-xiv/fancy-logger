import { isEmpty } from "@asd14/m/object"

import { formatDurationText, gradeDuration } from "#self/utils/duration.ts"
import type { DurationGrade, DurationThresholds } from "#self/utils/duration.ts"
import type { FancyLogEntry } from "#self/utils/entry.ts"
import { TYPES_TO_LABEL } from "#self/utils/level.ts"
import type { FancyType } from "#self/utils/level.ts"

/**
 * The console method of each entry type, so the browser console filters and
 * styles entries by type, eg. errors in red with a stack trace.
 */
const TYPES_TO_CONSOLE_METHOD: Record<
  FancyType,
  "error" | "warn" | "info" | "debug"
> = {
  error: "error",
  warn: "warn",
  info: "info",
  success: "info",
  debug: "debug",
}

/** The CSS of each entry type label. */
const TYPES_TO_STYLE: Record<FancyType, string> = {
  error: "color:#dc2626",
  warn: "color:#d97706",
  info: "color:#2563eb",
  success: "color:#16a34a",
  debug: "color:#9333ea",
}

/** The CSS of each duration grade. */
const GRADES_TO_STYLE: Record<DurationGrade, string> = {
  good: "color:#16a34a;font-weight:700",
  meh: "color:#d97706;font-weight:700",
  bad: "color:#dc2626;font-weight:700",
}

const DEFAULT_NAMESPACE_STYLE = "color:#3b82f6"

const NAMESPACE_STYLES = [
  DEFAULT_NAMESPACE_STYLE,
  "color:#8b5cf6",
  "color:#06b6d4",
  "color:#84cc16",
  "color:#f59e0b",
  "color:#ef4444",
]

const STYLE_RESET = "color:inherit"

/**
 * Hash a string to an unsigned 32-bit integer.
 */
const hashText = (input: string): number => {
  let hash = 7

  for (const char of input) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  }

  return hash
}

/**
 * Pick the CSS of a namespace by a hash of its name, so each namespace keeps one
 * color.
 */
const pickNamespaceStyle = (namespace: string): string =>
  NAMESPACE_STYLES[hashText(namespace) % NAMESPACE_STYLES.length] ??
  DEFAULT_NAMESPACE_STYLE

/**
 * Convert a text entry to console arguments: a header with `%c` marks, one CSS
 * string per mark, then the variables as an object when they have keys.
 */
const toConsoleArguments = (
  { type, namespace, message, variables, sinceLastEntryMs }: FancyLogEntry,
  { thresholds }: { thresholds: DurationThresholds }
): unknown[] => {
  const durationText =
    sinceLastEntryMs === undefined ? "" : formatDurationText(sinceLastEntryMs)
  const durationStyle =
    sinceLastEntryMs === undefined
      ? STYLE_RESET
      : GRADES_TO_STYLE[gradeDuration(sinceLastEntryMs, thresholds)]
  const header = `%c${TYPES_TO_LABEL[type]}%c %c${namespace}%c: ${message}%c ${durationText}`
  const consoleArguments: unknown[] = [
    header,
    TYPES_TO_STYLE[type],
    STYLE_RESET,
    pickNamespaceStyle(namespace),
    STYLE_RESET,
    durationStyle,
  ]

  if (!isEmpty(variables)) {
    consoleArguments.push(variables)
  }

  return consoleArguments
}

export { TYPES_TO_CONSOLE_METHOD, toConsoleArguments }
