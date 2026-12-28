import { walkIndexed } from "@asd14/m/any-value"

import {
  TYPES_TO_CONSOLE_METHOD,
  toConsoleArguments,
} from "./browser/utils/console-arguments.js"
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
import { DEFAULT_FORMAT, parseFormat } from "#self/utils/format.ts"
import type { FancyFormat } from "#self/utils/format.ts"
import { DEFAULT_LEVEL, parseLevel } from "#self/utils/level.ts"
import type { FancyLevel } from "#self/utils/level.ts"
import { buildLogMethods } from "#self/utils/log-methods.ts"
import type { LogMethods } from "#self/utils/log-methods.ts"
import { formatCycle } from "#self/utils/variables.ts"
import type { LogVariables, Redactor } from "#self/utils/variables.ts"

/** The logger that `buildLogger` returns in the browser. */
type LoggerInstance = LogMethods & {
  /**
   * Write a banner, eg. when a long job finishes. In JSON, write one `success`
   * entry.
   */
  tadaa: (input: TadaaInput) => void
}

/** Options for `buildLogger` in browser runtimes. */
type LoggerFactoryOptions = {
  /** The name before the message of each entry, eg. `"jobs/import"`. */
  namespace: string
  /**
   * The least severe entries to write, eg. `warn` writes `error` and `warn`
   * entries. The logger writes `success` entries and the `tadaa` banner at
   * every level.
   *
   * @default "info"
   */
  level?: FancyLevel
  /**
   * Write each entry as text for people, or as JSON for log pipelines.
   *
   * @default "text"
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

/**
 * Build a logger that writes each entry to the console: styled text people can
 * read, or JSON that log pipelines can parse. It also writes a `tadaa` banner.
 *
 * Each entry goes to the console method of its type, eg. `console.error` for
 * an `error` entry.
 *
 * @throws {Error} When `level` or `format` is unknown
 *
 * @example
 * import { buildLogger } from "@asd14/fancy-logger/browser"
 *
 * const logger = buildLogger({ namespace: "web/app" })
 *
 * logger.info("UI ready")
 */
const buildLogger = ({
  namespace,
  level: rawLevel,
  format: rawFormat,
  thresholds = DEFAULT_THRESHOLDS,
  defaultVariables = {},
  redactor,
  toJsonEntry = toDefaultJsonEntry,
}: LoggerFactoryOptions): LoggerInstance => {
  // Parse once, here: a JS caller can pass any string
  const level = parseLevel(rawLevel ?? DEFAULT_LEVEL)
  const format = parseFormat(rawFormat ?? DEFAULT_FORMAT)

  // Pick the format once, for the entries here and the `tadaa` banner below
  const formatEntry =
    format === "json"
      ? (entry: FancyLogEntry): unknown[] => [toJsonEntry(entry)]
      : (entry: FancyLogEntry): unknown[] =>
          toConsoleArguments(entry, { thresholds })

  // Pass the values as they are, so the devtools can expand them. With no
  // redactor, skip the walk, so the devtools also show each cycle as it is
  const toLogVariables =
    redactor === undefined
      ? (variables: LogVariables) => variables
      : (variables: LogVariables) =>
          walkIndexed<LogVariables>(
            { enter: redactor, cycle: formatCycle },
            variables
          )

  // Every entry passes here: the log methods and the JSON tadaa. Pick the
  // console method by the entry type, eg. `console.error` for an `error` entry
  const writeEntry: WriteEntryFn = entry => {
    console[TYPES_TO_CONSOLE_METHOD[entry.type]](
      ...formatEntry({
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
      : ({ title, message = "", note = "" }: TadaaInput) => {
          // A text banner shows only its own fields, as in Node. The JSON
          // tadaa is an entry, so it contains the default variables
          console.info(
            `TADAA! ${namespace}: ${title}`,
            toLogVariables({ message, note })
          )
        }

  return {
    ...buildLogMethods({ level, writeEntry }),
    tadaa: writeTadaa,
  }
}

export { buildLogger }
export type { FancyLogEntry, LoggerInstance, LoggerFactoryOptions, Redactor }
