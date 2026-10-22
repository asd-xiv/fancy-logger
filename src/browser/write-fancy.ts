import { TYPES_TO_LABEL } from "../const.js"
import type { FancyFormat, FancyType } from "../const.js"
import { hashText } from "../utils/string.js"
import type { DurationThresholds } from "../utils/time.js"

/**
 * The console method of each entry type, so the browser console filters and
 * styles entries by type, eg. errors in red with a stack trace.
 */
const TYPES_TO_CONSOLE_METHOD: Record<
  FancyType,
  "error" | "warn" | "info" | "debug"
> = {
  error: "error",
  warning: "warn",
  info: "info",
  success: "info",
  debug: "debug",
}

const TYPES_STYLE: Record<FancyType, string> = {
  error: "color:#dc2626",
  warning: "color:#d97706",
  info: "color:#2563eb",
  success: "color:#16a34a",
  debug: "color:#9333ea",
}

const NAMESPACE_STYLES = [
  "color:#3b82f6",
  "color:#8b5cf6",
  "color:#06b6d4",
  "color:#84cc16",
  "color:#f59e0b",
  "color:#ef4444",
]

const STYLE_RESET = "color:inherit"

const findNamespaceStyle = (namespace: string): string =>
  NAMESPACE_STYLES[hashText(namespace) % NAMESPACE_STYLES.length] ??
  "color:#3b82f6;font-weight:600"

const findSinceLastCallStyle = (
  sinceLastCallMs: number,
  thresholds: DurationThresholds
): string => {
  if (sinceLastCallMs < thresholds.good) {
    return "color:#16a34a;font-weight:700"
  }

  if (sinceLastCallMs < thresholds.meh) {
    return "color:#d97706;font-weight:700"
  }

  return "color:#dc2626;font-weight:700"
}

type WriteBrowserFancyOptions = {
  type: FancyType
  namespace: string
  format?: FancyFormat
  thresholds: DurationThresholds
  redactor?: (
    input: Record<PropertyKey, unknown>
  ) => Record<PropertyKey, unknown>
}

type WriteBrowserFancyCallOptions = {
  sinceLastCall: string
  sinceLastCallMs: number
}

/**
 * Build a browser writer for one entry type.
 *
 * In text format, write a styled header, then the variables as an object when
 * they have keys. In JSON format, write the entry as an object.
 */
const writeBrowserFancy =
  ({
    type,
    namespace,
    format,
    thresholds,
    redactor,
  }: WriteBrowserFancyOptions) =>
  (
    message: string,
    variables: Record<string, unknown> = {},
    { sinceLastCall, sinceLastCallMs }: WriteBrowserFancyCallOptions
  ) => {
    const redactedVariables = redactor ? redactor(variables) : variables

    if (format === "json") {
      const entry = {
        level: type,
        namespace,
        message,
        sinceLastCall,
        timestamp: new Date().toISOString(),
        vars: redactedVariables,
      }

      console[TYPES_TO_CONSOLE_METHOD[type]](entry)
      return
    }

    const text = `%c${TYPES_TO_LABEL[type]}%c %c${namespace}%c: ${message}%c ${sinceLastCall}`
    const logArguments: unknown[] = [
      text,
      TYPES_STYLE[type],
      STYLE_RESET,
      findNamespaceStyle(namespace),
      STYLE_RESET,
      findSinceLastCallStyle(sinceLastCallMs, thresholds),
    ]

    if (Object.keys(redactedVariables).length !== 0) {
      logArguments.push(redactedVariables)
    }

    console[TYPES_TO_CONSOLE_METHOD[type]](...logArguments)
  }

export { writeBrowserFancy }
export type { WriteBrowserFancyOptions, WriteBrowserFancyCallOptions }
