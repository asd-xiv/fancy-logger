import { combine, fgGray } from "@asd14/node-utils/colors"

import { TYPES_TO_LABEL } from "../const.js"
import type { FancyFormat, FancyType } from "../const.js"
import { formatVariables } from "../utils/format-variables.js"
import { write } from "../utils/runtime.js"

type Theme = {
  label: string
  color: (text: string) => string
}

/** Text theme per entry type in Node. */
const NODE_THEMES: Record<FancyType, Theme> = {
  error: { label: TYPES_TO_LABEL.error, color: combine("fgRed", "bold") },
  warning: {
    label: TYPES_TO_LABEL.warning,
    color: combine("fgYellow", "bold"),
  },
  info: { label: TYPES_TO_LABEL.info, color: combine("fgBlue", "bold") },
  success: {
    label: TYPES_TO_LABEL.success,
    color: combine("fgGreen", "bold"),
  },
  debug: {
    label: TYPES_TO_LABEL.debug,
    color: combine("fgMagenta", "bold"),
  },
}

type WriteNodeFancyOptions = {
  type: FancyType
  namespace?: string
  format?: FancyFormat
  output?: "stderr" | "stdout"
  redactor?: (
    input: Record<PropertyKey, unknown>
  ) => Record<PropertyKey, unknown>
  hasColor: boolean
}

type WriteNodeFancyCallOptions = {
  sinceLastCall?: string
}

/**
 * Build a Node writer for one entry type.
 *
 * The writer redacts the variables when a `redactor` is set, then writes text
 * or JSON.
 */
const writeNodeFancy =
  ({
    type,
    namespace,
    format,
    output = "stderr",
    redactor,
    hasColor,
  }: WriteNodeFancyOptions) =>
  (
    message: string,
    variables: Record<string, unknown> = {},
    { sinceLastCall }: WriteNodeFancyCallOptions = {}
  ) => {
    const redactedVariables = redactor ? redactor(variables) : variables

    if (format === "json") {
      const entry = {
        level: type,
        namespace,
        message,
        timestamp: new Date().toISOString(),
        vars: redactedVariables,
        ...(sinceLastCall ? { sinceLastCall } : {}),
      }

      write(output, JSON.stringify(entry) + "\n")
      return
    }

    const { label, color } = NODE_THEMES[type]
    const typeText = hasColor ? color(label) : label

    let namespaceText = namespace ? `${namespace}: ` : ""
    if (namespaceText.length !== 0 && hasColor) {
      namespaceText = fgGray(namespaceText)
    }

    const variablesText = formatVariables(redactedVariables, hasColor)

    write(
      output,
      `${typeText} ${namespaceText}${message}` +
        (variablesText ? " " + variablesText : "") +
        (sinceLastCall ? " " + sinceLastCall : "") +
        "\n"
    )
  }

export { writeNodeFancy }
export type { WriteNodeFancyOptions, WriteNodeFancyCallOptions }
