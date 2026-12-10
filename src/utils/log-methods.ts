import type { WriteEntryFn } from "./entry.js"
import { canWriteType } from "./level.js"
import type { FancyLevel, FancyType } from "./level.js"

/**
 * Write one entry of the method's type, eg. `warn` writes a `warn` entry.
 *
 * `success` writes at every level, the others only at the levels that allow
 * their type. The entry contains the time since the previous entry of
 * `error`, `warn`, `info`, `success` or `debug`, `sinceLastEntryMs` in JSON.
 * A call that the level hides writes no entry, and does not reset that time.
 *
 * @param message The text of the entry
 * @param variables Names to any values, eg. `{ userId: 7 }`. Default `{}`
 */
type LogMethod = (message: string, variables?: Record<string, unknown>) => void

type LogMethods = {
  error: LogMethod
  warn: LogMethod
  info: LogMethod
  success: LogMethod
  debug: LogMethod
}

/**
 * Build the five log methods. Each one checks the `level`, measures the time
 * since the previous entry these methods wrote, then passes the entry to
 * `writeEntry`. A call that the level hides does not count as the previous
 * entry.
 */
const buildLogMethods = ({
  level,
  writeEntry,
}: {
  level: FancyLevel
  writeEntry: WriteEntryFn
}): LogMethods => {
  let lastEntryMs = performance.now()

  const buildLogMethod =
    (type: FancyType): LogMethod =>
    (message, variables = {}) => {
      if (!canWriteType(level, type)) {
        return
      }

      const nowMs = performance.now()
      const sinceLastEntryMs = nowMs - lastEntryMs
      lastEntryMs = nowMs

      writeEntry({ type, message, variables, sinceLastEntryMs })
    }

  return {
    error: buildLogMethod("error"),
    warn: buildLogMethod("warn"),
    info: buildLogMethod("info"),
    success: buildLogMethod("success"),
    debug: buildLogMethod("debug"),
  }
}

export { buildLogMethods }
export type { LogMethods }
