import { writeBrowserFancy } from "./browser/write-fancy.js"
import { writeBrowserTadaa } from "./browser/write-tadaa.js"
import type { TadaaInput } from "./browser/write-tadaa.js"
import { canWriteType } from "./const.js"
import type { FancyFormat, FancyLevel, FancyType } from "./const.js"
import { DEFAULT_THRESHOLDS, formatFancyDuration } from "./utils/time.js"
import type { DurationThresholds } from "./utils/time.js"

const DEFAULT_FORMAT: FancyFormat = "text"
const DEFAULT_LEVEL: FancyLevel = "info"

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
  level = DEFAULT_LEVEL,
  format = DEFAULT_FORMAT,
  output = "stdout",
  thresholds = DEFAULT_THRESHOLDS,
  redactor,
}: LoggerFactoryOptions): LoggerInstance => {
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
