import { buildSpinner } from "./node/spinner.js"
import type { SpinnerInstance } from "./node/spinner.js"
import { formatTadaaText } from "./node/tadaa.js"
import {
  readDefaultFormat,
  readDefaultLevel,
} from "./node/utils/environment.js"
import { formatTextEntry } from "./node/utils/format-text.js"
import {
  canShowAnimation,
  canShowColor,
  canShowUnicode,
} from "./node/utils/terminal.js"
import { toLogValue } from "./node/utils/to-log-value.js"
import type { LogValueLimits } from "./node/utils/to-log-value.js"
import { DEFAULT_THRESHOLDS } from "#self/utils/duration.ts"
import type { DurationThresholds } from "#self/utils/duration.ts"
import {
  toJsonEntry as toDefaultJsonEntry,
  toTadaaEntry,
} from "#self/utils/entry.ts"
import type {
  FancyLogEntry,
  TadaaInput,
  WriteEntryFn,
} from "#self/utils/entry.ts"
import { parseFormat } from "#self/utils/format.ts"
import type { FancyFormat } from "#self/utils/format.ts"
import { parseLevel } from "#self/utils/level.ts"
import type { FancyLevel } from "#self/utils/level.ts"
import { buildLogMethods } from "#self/utils/log-methods.ts"
import type { LogMethods } from "#self/utils/log-methods.ts"
import type { LogVariables, Redactor } from "#self/utils/variables.ts"

/** The logger that `buildLogger` returns in Node. */
type LoggerInstance = LogMethods & {
  /**
   * Write a banner, eg. when a long job finishes. In JSON, write one `success`
   * entry.
   */
  tadaa: (input: TadaaInput) => void
  spinner: SpinnerInstance
}

/**
 * Options for `buildLogger` in Node runtimes. The limits cut the variables of
 * each entry, so one entry stays short in a terminal and small in a log
 * platform.
 */
type LoggerFactoryOptions = LogValueLimits & {
  /** The name before the message of each entry, eg. `"jobs/import"`. */
  namespace: string
  /**
   * The least severe entries to write, eg. `warn` writes `error` and `warn`
   * entries. The logger writes `success` entries, the `tadaa` banner and the
   * spinner at every level.
   *
   * @default LOG_LEVEL, else "info"
   */
  level?: FancyLevel
  /**
   * Write each entry as text for people, or as JSON for log pipelines.
   *
   * @default LOG_FORMAT, else "text"
   */
  format?: FancyFormat
  /**
   * The times, in milliseconds, that grade a duration, and so pick its color.
   *
   * @default { good: 100, meh: 500 }
   */
  thresholds?: DurationThresholds
  /**
   * Variables every entry of the logger contains. A call's variable of the
   * same name wins.
   *
   * @default {}
   */
  defaultVariables?: LogVariables
  /** Hide secrets in the variables of each entry, before the logger writes them. */
  redactor?: Redactor
  /**
   * Turn an entry into the object its JSON line contains, in place of the
   * default: `@timestamp`, `level`, `message`, `namespace`, `type` and `vars`.
   * The logger calls it only in the JSON format.
   */
  toJsonEntry?: (entry: FancyLogEntry) => Record<string, unknown>
}

/** Keep a string, and turn any other value into an empty string. */
const toText = (value: unknown): string =>
  typeof value === "string" ? value : ""

/**
 * Build a logger that writes each entry to stderr: colored text people can
 * read, or JSON that log pipelines can parse. It also writes a `tadaa` banner,
 * and a spinner for a long task.
 *
 * @throws {RangeError} When `maxDepth`, `maxItems`, `maxStringLength` or
 *   `maxValues` is not an integer of 1 or more
 * @throws {Error} When `level`, `format`, LOG_LEVEL or LOG_FORMAT is unknown
 *
 * @example
 * import { buildLogger } from "@asd14/fancy-logger/node"
 *
 * const logger = buildLogger({ namespace: "jobs/import" })
 *
 * logger.info("Worker ready")
 */
const buildLogger = ({
  namespace,
  level: rawLevel,
  format: rawFormat,
  thresholds = DEFAULT_THRESHOLDS,
  defaultVariables = {},
  redactor,
  toJsonEntry = toDefaultJsonEntry,
  maxDepth,
  maxItems,
  maxStringLength,
  maxValues,
}: LoggerFactoryOptions): LoggerInstance => {
  // Parse once, here. LOG_LEVEL and LOG_FORMAT can contain any string, and a JS
  // caller can pass one
  const level = parseLevel(rawLevel ?? readDefaultLevel())
  const format = parseFormat(rawFormat ?? readDefaultFormat())
  // JSON entries contain no color codes. In JSON, the spinner writes plain
  // entries, not animation frames
  const hasColor = format === "text" && canShowColor()
  const canAnimate = format === "text" && canShowAnimation()
  const hasUnicode = canShowUnicode()
  const limits = { maxDepth, maxItems, maxStringLength, maxValues }

  // A limit under 1 would cut every array, object or string down to a marker
  for (const [name, limit] of Object.entries(limits)) {
    if (limit !== undefined && !(Number.isInteger(limit) && limit >= 1)) {
      throw new RangeError(
        `Bad ${name} ${String(limit)} (${typeof limit}). Use an integer of 1 or more`
      )
    }
  }

  const toLogVariables = (variables: LogVariables) =>
    toLogValue(variables, { redactor, ...limits })

  const writeLine = (line: string): void => {
    process.stderr.write(`${line}\n`)
  }

  // Pick the format once, for the entries here and the `tadaa` banner below
  const formatEntry =
    format === "json"
      ? (entry: FancyLogEntry) => JSON.stringify(toJsonEntry(entry))
      : (entry: FancyLogEntry) =>
          formatTextEntry(entry, { hasColor, thresholds })

  // Every entry passes here: the log methods, the spinner and the JSON tadaa
  const writeEntry: WriteEntryFn = entry => {
    writeLine(
      formatEntry({
        ...entry,
        namespace,
        variables: toLogVariables({ ...defaultVariables, ...entry.variables }),
      })
    )
  }

  const writeTadaa =
    format === "json"
      ? (input: TadaaInput) => {
          writeEntry(toTadaaEntry(input))
        }
      : ({ title, message, note }: TadaaInput) => {
          // The redactor and the limits see the message and the note, as they
          // see variables. They skip the title, as they skip an entry's message
          const variables = toLogVariables({ message, note })

          process.stderr.write(
            formatTadaaText(
              {
                title,
                message: toText(variables["message"]),
                note: toText(variables["note"]),
              },
              { hasColor, hasUnicode, columns: process.stderr.columns || 80 }
            )
          )
        }

  return {
    ...buildLogMethods({ level, writeEntry }),
    tadaa: writeTadaa,
    spinner: buildSpinner({
      format,
      hasColor,
      canAnimate,
      toLogVariables,
      writeEntry,
    }),
  }
}

export { buildLogger }
export type { FancyLogEntry, LoggerInstance, LoggerFactoryOptions, Redactor }
