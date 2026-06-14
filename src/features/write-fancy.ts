import { combine, fgGray } from "@asd14/node-utils/colors"
import { writeOutput } from "../utils/runtime.js"
import { stringifyByType } from "../utils/string.js"

/**
 * Format variables as `name=value` pairs.
 *
 * Return an empty string when the input object has no keys.
 */
const formatVariables = (
  input: Record<string, unknown>,
  hasColor: boolean
): string => {
  if (Object.keys(input).length === 0) {
    return ""
  }

  return Object.entries(input)
    .map(([name, value]) =>
      hasColor
        ? `${fgGray(name + "=")}${stringifyByType(value)}`
        : `${name}=${stringifyByType(value)}`
    )
    .join(" ")
}

/** Log entry types emitted by this package. */
type WriteFancyType = "error" | "warning" | "info" | "success" | "debug"

/** Logger levels that gate which entry types can print. */
type WriteFancyLevel = "error" | "warning" | "info" | "debug"

/** Map each logger level to the entry types it allows. */
const LEVELS_TO_TYPES: Record<WriteFancyLevel, WriteFancyType[]> = {
  error: ["error"],
  warning: ["error", "warning"],
  info: ["error", "warning", "info", "success"],
  debug: ["error", "warning", "info", "success", "debug"],
}

type Theme = {
  label: string
  color: (text: string) => string
}

/** Text theme per log entry type. */
const THEMES: Record<WriteFancyType, Theme> = {
  error: { label: "ERR", color: combine("fgRed", "bold") },
  warning: { label: "WRN", color: combine("fgYellow", "bold") },
  info: { label: "INF", color: combine("fgBlue", "bold") },
  success: { label: "SUC", color: combine("fgGreen", "bold") },
  debug: { label: "DBG", color: combine("fgMagenta", "bold") },
}

/** Output format for log entries. */
type WriteFancyFormat = "text" | "json"

/** Options that configure one typed log writer. */
type WriteFancyOptions = {
  type: WriteFancyType
  namespace?: string
  level?: WriteFancyLevel
  format?: WriteFancyFormat
  output?: "stderr" | "stdout"
  redactor?: (
    input: Record<PropertyKey, unknown>
  ) => Record<PropertyKey, unknown>
  hasColor: boolean
}

/**
 * Build a writer for one log entry type.
 *
 * The writer gates by level, applies optional variable redaction, then writes
 * text or JSON.
 *
 * @example
 * const info = writeFancy({
 *   type: "info",
 *   namespace: "api",
 *   level: "info",
 *   format: "text",
 *   output: "stdout",
 *   hasColor: false,
 * })
 *
 * info("Request received", { method: "GET", path: "/users" })
 * // INF api: Request received method=GET path=/users
 */
const writeFancy =
  ({
    type,
    namespace,
    format,
    level = "warning",
    output = "stderr",
    redactor,
    hasColor,
  }: WriteFancyOptions) =>
  (message: string, variables: Record<string, unknown> = {}) => {
    // Skip output when the current level does not allow this type.
    if (!LEVELS_TO_TYPES[level].includes(type)) {
      return
    }

    const redactedVariables = redactor ? redactor(variables) : variables

    // Emit JSON for log aggregation.
    if (format === "json") {
      const logEntry = {
        level: type,
        namespace,
        message,
        timestamp: new Date().toISOString(),
        vars: redactedVariables,
      }
      writeOutput(output, JSON.stringify(logEntry) + "\n")
      return
    }

    // Emit text for humans.
    const { label, color } = THEMES[type]
    const typeString = hasColor ? color(label) : label

    let namespaceString = namespace ? `${namespace}: ` : ""
    if (namespaceString.length !== 0 && hasColor) {
      namespaceString = fgGray(namespaceString)
    }

    const variablesString = formatVariables(redactedVariables, hasColor)

    writeOutput(
      output,
      `${typeString} ${namespaceString}${message}` +
        (variablesString ? " " + variablesString : "") +
        "\n"
    )
  }

export { writeFancy, formatVariables }
export type {
  WriteFancyOptions,
  WriteFancyType,
  WriteFancyLevel,
  WriteFancyFormat,
}
