import type { WalkPath } from "@asd14/m/any-value"

/** The variables of a log call: names to any values. */
type LogVariables = Record<string, unknown>

/**
 * Hide secrets in the variables of an entry. The logger calls it on each value,
 * the parent before its children, with the path to the value, eg.
 * `["user", "password"]`. Return the value to write, or `undefined` to leave
 * the key out of the entry. The browser console still shows the key, as
 * `undefined`.
 *
 * At the root, `path` is `[]` and `value` is the whole variables object.
 * Return an object there.
 *
 * In Node, a `Map` with only string keys becomes an object. Any other `Map`
 * becomes `[key, value]` pairs, so its `path` holds no key name, eg.
 * `["map", 0, 0]` is the first key. The same `Map` variable can switch between
 * the 2 shapes as its key types change.
 *
 * In the browser, the logger keeps the values as they are. The redactor gets a
 * `Map`, a `Set`, an `Error`, a `Date` or a class instance as a whole, and
 * never the values inside it.
 *
 * @example
 * const hidePassword: Redactor = (value, path) =>
 *   path.at(-1) === "password" ? "[REDACTED]" : value
 */
type Redactor = (value: unknown, path: WalkPath) => unknown

/**
 * Format the path to the ancestor that a value contains, eg.
 * `"[Circular: team]"`, or `"[Circular]"` when the ancestor is the variables
 * object itself.
 */
const formatCycle = (path: WalkPath): string =>
  path.length === 0 ? "[Circular]" : `[Circular: ${path.join(".")}]`

export { formatCycle }
export type { LogVariables, Redactor }
