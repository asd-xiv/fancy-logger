import { writeFancy } from "./features/write-fancy.js"
import type {
  WriteFancyFormat,
  WriteFancyLevel,
} from "./features/write-fancy.js"

const DEFAULT_FORMAT: WriteFancyFormat = "text"
const DEFAULT_LEVEL: WriteFancyLevel = "info"

type OutputMethod = (
  message: string,
  variables?: Record<string, unknown>
) => void

/** Input payload for `logger.tadaa`. */
type TadaaInput = {
  title: string
  message?: string
  note?: string
}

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
  level?: WriteFancyLevel
  format?: WriteFancyFormat
  output?: "stderr" | "stdout"
  redactor?: (
    input: Record<PropertyKey, unknown>
  ) => Record<PropertyKey, unknown>
}

const canShowSuccess = (level: WriteFancyLevel): boolean =>
  level === "info" || level === "debug"

const writeTadaa = (options: {
  input: TadaaInput
  namespace: string
  level: WriteFancyLevel
  format: WriteFancyFormat
  output: "stderr" | "stdout"
  redactor?: (
    input: Record<PropertyKey, unknown>
  ) => Record<PropertyKey, unknown>
}): void => {
  const { input, namespace, level, format, output, redactor } = options

  if (!canShowSuccess(level)) {
    return
  }

  const { title, message = "", note = "" } = input

  writeFancy({
    type: "success",
    namespace,
    level,
    format,
    output,
    redactor,
    hasColor: false,
  })(`TADAA! ${title}`, { message, note })
}

/**
 * Build a browser logger with text or JSON output.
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
  redactor,
}: LoggerFactoryOptions): LoggerInstance => ({
  error: writeFancy({
    type: "error",
    namespace,
    level,
    format,
    output,
    redactor,
    hasColor: false,
  }),
  warn: writeFancy({
    type: "warning",
    namespace,
    level,
    format,
    output,
    redactor,
    hasColor: false,
  }),
  info: writeFancy({
    type: "info",
    namespace,
    level,
    format,
    output,
    redactor,
    hasColor: false,
  }),
  success: writeFancy({
    type: "success",
    namespace,
    level,
    format,
    output,
    redactor,
    hasColor: false,
  }),
  debug: writeFancy({
    type: "debug",
    namespace,
    level,
    format,
    output,
    hasColor: false,
  }),
  tadaa: input => {
    writeTadaa({
      input,
      namespace,
      level,
      format,
      output,
      redactor,
    })
  },
})

export { buildLogger }
export type { LoggerInstance, LoggerFactoryOptions, TadaaInput }
