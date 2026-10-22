import { writeBrowserFancy } from "./browser/write-fancy.js"
import { writeBrowserTadaa } from "./browser/write-tadaa.js"
import type { TadaaInput } from "./browser/write-tadaa.js"
import { canWriteType, parseFormat, parseLevel } from "./const.js"
import type { FancyFormat, FancyLevel, FancyType } from "./const.js"
import { DEFAULT_THRESHOLDS, formatFancyDuration } from "./utils/time.js"
import type { DurationThresholds } from "./utils/time.js"

const DEFAULT_FORMAT = "text"
const DEFAULT_LEVEL = "info"

type OutputMethod = (
  message: string,
  variables?: Record<string, unknown>
) => void

/** Logger API exposed by the browser entrypoint. */
type LoggerInstance = {
  error: OutputMethod
  warn: OutputMethod
  info: OutputMethod
  success: OutputMethod
  debug: OutputMethod
  tadaa: (input: TadaaInput) => void
}

/** Options for `buildLogger` in browser runtimes. */
type LoggerFactoryOptions = {
  namespace: string
  level?: FancyLevel
  format?: FancyFormat
  output?: "stderr" | "stdout"
  thresholds?: DurationThresholds
  redactor?: (
    input: Record<PropertyKey, unknown>
  ) => Record<PropertyKey, unknown>
}

/**
 * Build a browser logger with text or JSON format, and a `tadaa` banner.
 *
 * @example
 * import { buildLogger } from "@asd14/fancy-logger/browser"
 *
 * const logger = buildLogger({ namespace: "web/app", level: "info" })
 * logger.info("Loaded", { route: "/home" })
 * logger.tadaa({
 *   title: "MCP connected",
 *   message: "ws://localhost:3000",
 * })
 */
const buildLogger = ({
  namespace,
  level: rawLevel,
  format: rawFormat,
  output = "stdout",
  thresholds = DEFAULT_THRESHOLDS,
  redactor,
}: LoggerFactoryOptions): LoggerInstance => {
  // Check once, here: LOG_LEVEL, LOG_FORMAT and a JS caller pass any string
  const level = parseLevel(rawLevel ?? DEFAULT_LEVEL)
  const format = parseFormat(rawFormat ?? DEFAULT_FORMAT)
  let lastCallMs = performance.now()

  const buildOutputMethod = (type: FancyType): OutputMethod => {
    const write = writeBrowserFancy({
      type,
      namespace,
      format,
      output,
      thresholds,
      redactor,
    })

    return (message, variables = {}) => {
      if (!canWriteType(level, type)) {
        return
      }

      const nowMs = performance.now()
      const sinceLastCallMs = nowMs - lastCallMs
      lastCallMs = nowMs

      const sinceLastCall = formatFancyDuration(sinceLastCallMs, {
        hasColor: false,
        thresholds,
      })

      write(message, variables, { sinceLastCall, sinceLastCallMs })
    }
  }

  return {
    error: buildOutputMethod("error"),
    warn: buildOutputMethod("warning"),
    info: buildOutputMethod("info"),
    success: buildOutputMethod("success"),
    debug: buildOutputMethod("debug"),
    tadaa: input => {
      writeBrowserTadaa({
        input,
        namespace,
        format,
        output,
      })
    },
  }
}

export { buildLogger }
export type { LoggerInstance, LoggerFactoryOptions }
