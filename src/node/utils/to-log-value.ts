import { toJsonNode, walked, walkIndexed } from "@asd14/m/any-value"
import type { WalkPath } from "@asd14/m/any-value"
import { pick } from "@asd14/m/object"
import { isArray, isPlainObject } from "@asd14/m/type-guard"

import { formatCycle } from "#self/utils/variables.ts"
import type { LogVariables, Redactor } from "#self/utils/variables.ts"

type LogValueLimits = {
  /**
   * How many levels of arrays and objects to keep in the variables of an
   * entry. A deeper one becomes a marker, eg. `"[Object: 3 keys]"`
   *
   * @default 5
   */
  maxDepth?: number
  /**
   * The most items of an array, and keys of an object, to keep. The rest
   * become one marker, eg. `"… 20 more items"`
   *
   * @default 100
   */
  maxItems?: number
  /**
   * The most characters of a string to keep. A marker counts the rest, eg.
   * `"… [40 more characters]"`. When a line break falls within the limit, the
   * string ends after the last one, so it keeps each line whole, eg. a stack
   * frame
   *
   * @default 250
   */
  maxStringLength?: number
  /**
   * The most keys and items to keep in the variables of an entry, over every
   * level. An array or an object past it keeps what fits, then a marker, eg.
   * `"… 20 more items"`. It becomes a marker when nothing fits, eg.
   * `"[Object: 3 keys]"`
   *
   * @default 1000
   */
  maxValues?: number
}

type ToLogValueFn = (
  variables: LogVariables,
  options?: LogValueLimits & {
    /**
     * Hide secrets. The walk calls it on each value as logged, before it turns
     * the value into plain data.
     *
     * @default value => value
     */
    redactor?: Redactor
  }
) => LogVariables

/**
 * Format a count with its noun, singular for 1, eg. `"1 more item"` or
 * `"3 more items"`.
 */
const formatCount = (count: number, noun: string): string =>
  `${String(count)} ${noun}${count === 1 ? "" : "s"}`

/**
 * Turn one value into plain data, as `toJsonNode` of `@asd14/m` does. It
 * differs where a reader would lose what they need, or where a field would
 * contain 2 types in a log platform.
 */
const toPlainNode = (value: unknown): unknown => {
  if (typeof value === "function") {
    return value.name === ""
      ? "[Function (anonymous)]"
      : `[Function: ${value.name}]`
  }

  if (typeof value === "symbol") {
    return value.toString()
  }

  if (typeof value === "number" && !Number.isFinite(value)) {
    return undefined
  }

  return toJsonNode(value)
}

/**
 * Turn the variables of an entry into plain data, cut to the limits, so one
 * entry stays short in a terminal and small in a log platform.
 *
 * The walk calls 3 functions on each value, the parent before its children:
 *
 * 1. `redactor`, on the value as logged, eg. an Error or a Map
 * 2. `toPlainNode`, which turns the value into plain data, as `toJsonNode` of
 *    `@asd14/m` does, eg. a Date becomes its ISO string, and an Error its
 *    name, message, stack, own keys and cause. It differs from `toJsonNode` in
 *    3 cases:
 *    - A function becomes `"[Function: onDone]"`
 *    - A symbol becomes `"Symbol(id)"`
 *    - `NaN`, `Infinity` and `-Infinity` become `undefined`, so neither format
 *      writes the key
 * 3. `cutNode`, which cuts the value to the limits, before the walk enters an
 *    array or an object
 *
 * A value that contains its ancestor becomes the path to it, eg.
 * `"[Circular: team]"`.
 *
 * The result shares with the variables each part the walk does not change.
 * Never write into it.
 *
 * @example
 * toLogValue(
 *   { count: NaN, onDone: function onDone() {}, tags: ["a", "b", "c"] },
 *   { maxItems: 2 }
 * )
 * // => { count: undefined, onDone: "[Function: onDone]", tags: ["a", "b", "… 1 more item"] }
 */
const toLogValue: ToLogValueFn = (
  variables,
  {
    redactor = (value: unknown) => value,
    maxDepth = 5,
    maxItems = 100,
    maxStringLength = 250,
    maxValues = 1000,
  } = {}
) => {
  // The keys and items kept so far, over every level, for maxValues. cutNode
  // counts them when it keeps an array or an object, so the walk never enters
  // a child past maxValues. The walk finds a cycle only after cutNode, so the
  // keys of an object that contains its ancestor count too
  let valueCount = 0
  const toKeepCount = (size: number): number =>
    Math.min(size, maxItems, maxValues - valueCount)

  const cutNode = (node: unknown, path: WalkPath): unknown => {
    if (typeof node === "string" && node.length > maxStringLength) {
      const lineBreakIndex = node.lastIndexOf("\n", maxStringLength - 1)
      const keptText =
        lineBreakIndex > 0
          ? node.slice(0, lineBreakIndex + 1)
          : node.slice(0, maxStringLength)

      return `${keptText}… [${formatCount(node.length - keptText.length, "more character")}]`
    }

    // The variables object itself stays an object. Past maxItems or
    // maxValues, it keeps what fits
    const isNested = path.length !== 0

    if (isArray(node)) {
      const keepCount = toKeepCount(node.length)

      if (
        isNested &&
        (path.length >= maxDepth || (keepCount === 0 && node.length !== 0))
      ) {
        return `[Array: ${formatCount(node.length, "item")}]`
      }

      valueCount += keepCount

      if (keepCount < node.length) {
        return [
          ...node.slice(0, keepCount),
          // The walk calls `enter` on each item. `walked` makes it skip the
          // marker, so cutNode cannot cut it
          walked(`… ${formatCount(node.length - keepCount, "more item")}`),
        ]
      }
    }

    if (isPlainObject(node)) {
      const keys = Object.keys(node)
      const keepCount = toKeepCount(keys.length)

      if (
        isNested &&
        (path.length >= maxDepth || (keepCount === 0 && keys.length !== 0))
      ) {
        return `[Object: ${formatCount(keys.length, "key")}]`
      }

      valueCount += keepCount

      if (keepCount < keys.length) {
        return {
          ...pick(keys.slice(0, keepCount), node),
          "…": walked(formatCount(keys.length - keepCount, "more key")),
        }
      }
    }

    return node
  }

  return walkIndexed<LogVariables>(
    {
      enter: (value: unknown, path: WalkPath) =>
        cutNode(toPlainNode(redactor(value, path)), path),
      cycle: formatCycle,
    },
    variables
  )
}

export { toLogValue }
export type { LogValueLimits, ToLogValueFn }
