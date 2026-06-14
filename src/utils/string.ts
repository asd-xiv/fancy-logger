/**
 * Convert any JavaScript value to a log string.
 *
 * Objects are JSON encoded when possible. Circular objects fall back to
 * `String(input)`.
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

export { stringifyByType }
