import { roundDuration } from "./duration.js"
import type { FancyLevel, FancyType } from "./level.js"
import type { LogVariables } from "./variables.js"

/** One entry, before the logger turns it into text or JSON. */
type FancyLogEntry = {
  /** The type of the entry. */
  type: FancyType
  /** The name before the message of each entry. */
  namespace: string
  message: string
  /** The variables, after the redactor and, in Node, the limits. */
  variables: LogVariables
  /** The time since the previous entry of the log methods, in milliseconds. */
  sinceLastEntryMs?: number
  /** The time since a spinner task started, on its stop entry, in milliseconds. */
  sinceSpinnerStartMs?: number
}

/**
 * Write an entry. The logger adds its `namespace`, and merges
 * `defaultVariables` with the entry's variables. The entry's variable wins on
 * a shared name.
 */
type WriteEntryFn = (entry: Omit<FancyLogEntry, "namespace">) => void

/**
 * The JSON shape of an entry, the same in Node and the browser. Log platforms
 * read these fields with no parser config:
 *
 * - `@timestamp`: Datadog, LogScale and Splunk read it as the event time
 * - `level`: Datadog, Loki and AWS Lambda read it as the severity
 * - `namespace`: the `namespace` of the logger, a plain field
 * - `type`: `success`, only on a `success` entry, a plain field
 * - `vars`: Datadog, LogScale, Splunk, Loki and AWS Lambda read it as the
 *   variables
 */
type JsonEntry = {
  "@timestamp": string
  "level": FancyLevel
  "message": string
  "namespace": string
  "type"?: "success"
  "vars": Record<string, unknown>
  "sinceLastEntryMs"?: number
}

/**
 * Turn an entry into its JSON object. Log platforms read only `error`, `warn`,
 * `info` and `debug` as a severity. For a `success` entry, it sets `level` to
 * `info` and `type` to `success`.
 *
 * Times stay numbers in milliseconds, rounded to 2 decimals, so a log pipeline
 * can compute with them. On a spinner stop entry, it adds
 * `sinceSpinnerStartMs` to `vars`, next to the other variables.
 */
const toJsonEntry = ({
  type,
  namespace,
  message,
  variables,
  sinceLastEntryMs,
  sinceSpinnerStartMs,
}: FancyLogEntry): JsonEntry => {
  const isSuccess = type === "success"
  const jsonEntry: JsonEntry = {
    "@timestamp": new Date().toISOString(),
    "level": isSuccess ? "info" : type,
    "message": message,
    "namespace": namespace,
    "vars": variables,
  }

  if (isSuccess) {
    jsonEntry.type = "success"
  }

  if (sinceLastEntryMs !== undefined) {
    jsonEntry.sinceLastEntryMs = roundDuration(sinceLastEntryMs)
  }

  if (sinceSpinnerStartMs !== undefined) {
    jsonEntry.vars = {
      ...variables,
      sinceSpinnerStartMs: roundDuration(sinceSpinnerStartMs),
    }
  }

  return jsonEntry
}

type TadaaInput = {
  /** The title of the banner. */
  title: string
  /**
   * The line under the title.
   *
   * @default ""
   */
  message?: string
  /**
   * The line under the message, in gray.
   *
   * @default ""
   */
  note?: string
}

/**
 * Turn a `tadaa` banner into one `success` entry, with the message and the
 * note as variables.
 */
const toTadaaEntry = ({
  title,
  message = "",
  note = "",
}: TadaaInput): Omit<FancyLogEntry, "namespace"> => ({
  type: "success",
  message: `TADAA! ${title}`,
  variables: { message, note },
})

export { toJsonEntry, toTadaaEntry }
export type { FancyLogEntry, TadaaInput, WriteEntryFn }
