import {
  DEFAULT_FORMAT,
  DEFAULT_LEVEL,
  canShowAnimation,
  canShowColor,
  canWriteType,
  parseFormat,
  parseLevel,
} from "./const.js"
import type { FancyFormat, FancyLevel, FancyType } from "./const.js"
import type { SpinnerInstance } from "./node/spinner.js"
import { buildSpinner } from "./node/spinner.js"
import { writeNodeFancy } from "./node/write-fancy.js"
import type { TadaaInput } from "./node/write-tadaa.js"
import { writeNodeTadaa } from "./node/write-tadaa.js"
import { DEFAULT_THRESHOLDS, formatFancyDuration } from "./utils/time.js"
import type { DurationThresholds } from "./utils/time.js"

type OutputMethod = (
  message: string,
  variables?: Record<string, unknown>
) => void

/** Logger API exposed by the Node entrypoint. */
type LoggerInstance = {
  error: OutputMethod
  warn: OutputMethod
  info: OutputMethod
  success: OutputMethod
  debug: OutputMethod
  tadaa: (input: TadaaInput) => void
  spinner: SpinnerInstance
}

/** Options for `buildLogger` in Node runtimes. */
type LoggerFactoryOptions = {
  namespace: string
  level?: FancyLevel
  format?: FancyFormat
  thresholds?: DurationThresholds
  redactor?: (
    input: Record<PropertyKey, unknown>
  ) => Record<PropertyKey, unknown>
}

/**
 * Build a Node logger with text or JSON format, a `tadaa` banner, and a
 * spinner.
 *
 * Each entry that passes the `level` guard carries `sinceLastCall`, the time
 * since the previous written entry.
 * `spinner.stop()` returns numeric task stats.
 *
 * @example
 * import { buildLogger } from "@asd14/fancy-logger/node"
 *
 * const logger = buildLogger({ namespace: "api", level: "info" })
 * logger.info("Request received", { path: "/users" })
 *
 * const task = logger.spinner.start("Sync users", {
 *   context: { page: 1 },
 *   total: 3,
 *   stopLabel: "Sync complete",
 * })
 * task.setCurrent({ page: 2 })
 * task.tick()
 * const stats = task.stop()
 * logger.info("Sync stats", stats)
 */
const buildLogger = ({
  namespace,
  level: rawLevel,
  format: rawFormat,
  thresholds = DEFAULT_THRESHOLDS,
  redactor,
}: LoggerFactoryOptions): LoggerInstance => {
  // Check once, here: LOG_LEVEL, LOG_FORMAT and a JS caller pass any string
  const level = parseLevel(rawLevel ?? DEFAULT_LEVEL)
  const format = parseFormat(rawFormat ?? DEFAULT_FORMAT)
  // JSON entries carry no color codes, and no animation frames mix with them
  const hasColor = format === "text" && canShowColor()
  const canAnimate = format === "text" && canShowAnimation()
  let lastCallMs = performance.now()

  const buildTypedWrite = (type: FancyType): OutputMethod => {
    const write = writeNodeFancy({
      type,
      namespace,
      format,
      redactor,
      hasColor,
    })

    return (message, variables = {}) => {
      if (!canWriteType(level, type)) {
        return
      }

      const nowMs = performance.now()
      const sinceLastCall = formatFancyDuration(nowMs - lastCallMs, {
        hasColor,
        thresholds,
      })

      lastCallMs = nowMs
      write(message, variables, { sinceLastCall })
    }
  }

  return {
    error: buildTypedWrite("error"),
    warn: buildTypedWrite("warning"),
    info: buildTypedWrite("info"),
    success: buildTypedWrite("success"),
    debug: buildTypedWrite("debug"),
    tadaa: input => {
      writeNodeTadaa({
        input,
        namespace,
        format,
        hasColor,
      })
    },
    spinner: buildSpinner({
      namespace,
      format,
      hasColor,
      canAnimate,
      thresholds,
      redactor,
    }),
  }
}

export { buildLogger }
export type { LoggerInstance, LoggerFactoryOptions }
