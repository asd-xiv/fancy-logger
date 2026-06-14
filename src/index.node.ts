import { combine, fgGray } from "@asd14/node-utils/colors"

import { buildSpinner } from "./features/spinner.js"
import type { SpinnerInstance } from "./features/spinner.js"
import { writeFancy } from "./features/write-fancy.js"
import type {
  WriteFancyFormat,
  WriteFancyLevel,
} from "./features/write-fancy.js"
import { writeOutput } from "./utils/runtime.js"
import { DEFAULT_THRESHOLDS } from "./utils/time.js"
import type { DurationThresholds } from "./utils/time.js"

const DEFAULT_FORMAT: WriteFancyFormat =
  (process.env["LOG_FORMAT"] as WriteFancyFormat | undefined) || "text"

const DEFAULT_LEVEL: WriteFancyLevel =
  (process.env["LOG_LEVEL"] as WriteFancyLevel | undefined) || "info"

// Disable color in CI, production, and non-TTY output.
const HAS_COLOR =
  !process.env["CI"] &&
  !process.env["NODE_ENV"]?.includes("production") &&
  process.stdout.isTTY

type OutputMethod = (
  message: string,
  variables?: Record<string, unknown>
) => void

type TadaaInput = {
  title: string
  message?: string
  note?: string
}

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
  level?: WriteFancyLevel
  format?: WriteFancyFormat
  output?: "stderr" | "stdout"
  thresholds?: DurationThresholds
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
  hasColor: boolean
  redactor?: (
    input: Record<PropertyKey, unknown>
  ) => Record<PropertyKey, unknown>
}): void => {
  const { input, namespace, level, format, output, hasColor, redactor } =
    options

  if (!canShowSuccess(level)) {
    return
  }

  const { title, message = "", note = "" } = input

  if (format === "json") {
    writeFancy({
      type: "success",
      namespace,
      level,
      format,
      output,
      redactor,
      hasColor,
    })(`TADAA! ${title}`, { message, note })
    return
  }

  const termWidth = process.stdout.columns || 80
  const contentLength = Math.max(
    title.length,
    ...(message ? message.split("\n").map(item => item.length) : []),
    ...(note ? note.split("\n").map(item => item.length) : [])
  )
  const borderLength = Math.min(termWidth, contentLength + 25)
  const borderText = "═".repeat(borderLength)
  const starText = "★"
  const pointerText = "▶"

  const border = hasColor ? combine("fgCyan", "bold")(borderText) : borderText
  const star = hasColor ? combine("fgYellow", "bold")(starText) : starText
  const titleText = hasColor ? combine("fgGreen", "bold")(title) : title
  const label = hasColor ? combine("fgWhite", "bold")("TADAA!") : "TADAA!"
  const pointer = hasColor
    ? combine("fgCyan", "bold")(pointerText)
    : pointerText

  writeOutput(output, `${border}\n`)
  writeOutput(output, `${star} ${label} ${star} ${titleText}\n`)
  if (message.length !== 0) {
    writeOutput(output, `${pointer} ${message}\n`)
  }
  if (note.length !== 0) {
    const noteLine = hasColor
      ? fgGray(`${pointerText} ${note}`)
      : `${pointer} ${note}`
    writeOutput(output, `${noteLine}\n`)
  }
  writeOutput(output, `${border}\n`)
}

/**
 * Build a Node logger with text or JSON output, a `tadaa` banner, and a
 * spinner.
 *
 * @example
 * import { buildLogger } from "@asd14/fancy-logger/node"
 *
 * const logger = buildLogger({ namespace: "api", level: "info" })
 * logger.info("Request received", { path: "/users" })
 *
 * const task = logger.spinner.start("Sync users", { page: 1 }, { total: 3 })
 * task.tick({ page: 2 })
 * task.stop("done")
 */
const buildLogger = ({
  namespace,
  level = DEFAULT_LEVEL,
  format = DEFAULT_FORMAT,
  output = "stderr",
  thresholds = DEFAULT_THRESHOLDS,
  redactor,
}: LoggerFactoryOptions): LoggerInstance => ({
  error: writeFancy({
    type: "error",
    namespace,
    level,
    format,
    output,
    redactor,
    hasColor: HAS_COLOR,
  }),
  warn: writeFancy({
    type: "warning",
    namespace,
    level,
    format,
    output,
    redactor,
    hasColor: HAS_COLOR,
  }),
  info: writeFancy({
    type: "info",
    namespace,
    level,
    format,
    output,
    redactor,
    hasColor: HAS_COLOR,
  }),
  success: writeFancy({
    type: "success",
    namespace,
    level,
    format,
    output,
    redactor,
    hasColor: HAS_COLOR,
  }),
  debug: writeFancy({
    type: "debug",
    namespace,
    level,
    format,
    output,
    hasColor: HAS_COLOR,
  }),
  tadaa: input => {
    writeTadaa({
      input,
      namespace,
      level,
      format,
      output,
      hasColor: HAS_COLOR,
      redactor,
    })
  },
  spinner: buildSpinner({
    namespace,
    level,
    format,
    output,
    hasColor: HAS_COLOR,
    thresholds,
    redactor,
  }),
})

export { buildLogger }
export type { LoggerInstance, LoggerFactoryOptions }
