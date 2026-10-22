/**
 * Convert any JavaScript value to the text of an entry.
 *
 * Encode an object as JSON. Fall back to `String(input)` when JSON cannot
 * encode it, eg. a circular object.
 */
const stringifyByType = (input: unknown): string => {
  if (input === null) return "null"
  if (input === undefined) return "undefined"

  switch (typeof input) {
    case "string":
      return input
    case "number":
    case "boolean":
    case "bigint":
      return String(input)
    case "symbol":
      return input.toString()
    case "function":
      return input.name ? `[Function: ${input.name}]` : "[Function]"
    case "object": {
      if (input instanceof RegExp) return input.toString()
      if (input instanceof Date) return input.toISOString()
      if (input instanceof Error) return `${input.name}: ${input.message}`
      if (input instanceof Map) return JSON.stringify(Object.fromEntries(input))
      if (input instanceof Set) return JSON.stringify([...input])

      try {
        return JSON.stringify(input)
      } catch {
        // eslint-disable-next-line @typescript-eslint/no-base-to-string
        return String(input)
      }
    }
    default:
      return "[Unknown]"
  }
}

/**
 * Return the length of the longest line in `input`, or 0 when `input` is empty
 * or missing.
 */
const maxLineLength = (input?: string) => {
  if (!input) {
    return 0
  }

  let size = 0
  for (const line of input.split("\n")) {
    if (size < line.length) {
      size = line.length
    }
  }

  return size
}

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

export { stringifyByType, maxLineLength, hashText }
