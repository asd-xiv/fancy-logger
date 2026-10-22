import { fgGray } from "@asd14/node-utils/colors"

import { stringifyByType } from "./string.js"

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

export { formatVariables }
