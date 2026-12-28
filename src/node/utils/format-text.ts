import { filter, join } from "@asd14/m/array"
import { not, pipe } from "@asd14/m/function"
import { isEmpty } from "@asd14/m/string"
import { isPlainObject } from "@asd14/m/type-guard"

import { style } from "./terminal.js"
import { formatDurationText, gradeDuration } from "#self/utils/duration.ts"
import type { DurationGrade, DurationThresholds } from "#self/utils/duration.ts"
import type { FancyLogEntry } from "#self/utils/entry.ts"
import { TYPES_TO_LABEL } from "#self/utils/level.ts"
import type { FancyType } from "#self/utils/level.ts"

/** The color of each entry type label. */
const TYPES_TO_COLOR_FN: Record<FancyType, (text: string) => string> = {
  error: style(["red", "bold"]),
  warn: style(["yellow", "bold"]),
  info: style(["blue", "bold"]),
  success: style(["green", "bold"]),
  debug: style(["magenta", "bold"]),
}

/** The color of each duration grade. */
const GRADES_TO_COLOR_FN: Record<DurationGrade, (text: string) => string> = {
  good: style("green"),
  meh: style("yellow"),
  bad: style("red"),
}

const toGray = style("gray")

type ErrorShape = {
  name: string
  message: string
  stack: string
  cause?: unknown
}

/**
 * Tell if a value is an error, after `toLogValue` turned it into a plain
 * object: it has a string `name`, `message` and `stack`.
 */
const isErrorShape = (value: unknown): value is ErrorShape =>
  isPlainObject(value) &&
  typeof value["name"] === "string" &&
  typeof value["message"] === "string" &&
  typeof value["stack"] === "string"

/**
 * Format the first line of an error, as `Error.prototype.toString` does:
 * `name: message`, or only the one that is not empty.
 */
const formatErrorHeader = ({ name, message }: ErrorShape): string => {
  if (message === "") {
    return name
  }

  return name === "" ? message : `${name}: ${message}`
}

/**
 * Format a value, as `toLogValue` returns it, as text: a string as it is,
 * an error as its first line, eg. `TypeError: Bad id`, and any other value as
 * JSON.
 */
const formatValue = (input: unknown): string => {
  if (typeof input === "string") {
    return input
  }

  if (isErrorShape(input)) {
    return formatErrorHeader(input)
  }

  return JSON.stringify(input)
}

/**
 * Turn the stack of an error, then each cause under it, into the lines of the
 * stack block under an `error` entry. The entry line already shows the first
 * line of the error.
 */
const toStackLines = (error: ErrorShape): string[] => {
  const header = formatErrorHeader(error)
  const frames = error.stack.startsWith(header)
    ? error.stack.slice(header.length)
    : error.stack
  const frameLines = frames
    .split("\n")
    .map(line => line.trim())
    .filter(line => line !== "")
    .map(line => `    ${line}`)

  if (error.cause === undefined) {
    return frameLines
  }

  return [
    ...frameLines,
    `  Caused by: ${formatValue(error.cause)}`,
    ...(isErrorShape(error.cause) ? toStackLines(error.cause) : []),
  ]
}

/**
 * Format variables as `name=value` pairs.
 *
 * Return an empty string when it has no variables, or every variable is
 * `undefined`.
 */
const formatVariables = (
  input: Record<string, unknown>,
  { hasColor }: { hasColor: boolean }
): string =>
  Object.entries(input)
    // `toLogValue` turns NaN and Infinity into undefined. JSON leaves such a
    // variable out, and so does the text
    .filter(([, value]) => value !== undefined)
    .map(([name, value]) =>
      hasColor
        ? `${toGray(name + "=")}${formatValue(value)}`
        : `${name}=${formatValue(value)}`
    )
    .join(" ")

/**
 * Format a duration as text. When `hasColor` is true, color it by its grade
 * against `thresholds`.
 */
const formatColoredDuration = (
  durationMs: number,
  {
    hasColor,
    thresholds,
  }: { hasColor: boolean; thresholds: DurationThresholds }
): string => {
  const text = formatDurationText(durationMs)

  return hasColor
    ? GRADES_TO_COLOR_FN[gradeDuration(durationMs, thresholds)](text)
    : text
}

/**
 * Format an entry as text: a line with the type label, the namespace, the
 * message, the variables, then the duration when the entry has one, colored by
 * its grade against `thresholds`.
 *
 * Under the line of an `error` entry, the stack block of each error variable
 * follows. Other entries show an error variable only as its first line, eg.
 * `TypeError: Bad id`.
 */
const formatTextEntry = (
  {
    type,
    namespace,
    message,
    variables,
    sinceLastEntryMs,
    sinceSpinnerStartMs,
  }: FancyLogEntry,
  {
    hasColor,
    thresholds,
  }: { hasColor: boolean; thresholds: DurationThresholds }
): string => {
  const label = TYPES_TO_LABEL[type]
  const typeText = hasColor ? TYPES_TO_COLOR_FN[type](label) : label

  let namespaceText = namespace ? `${namespace}: ` : ""
  if (namespaceText.length !== 0 && hasColor) {
    namespaceText = toGray(namespaceText)
  }

  const variablesText = formatVariables(variables, { hasColor })
  // A spinner stop entry shows its task duration in the same place
  const durationMs = sinceLastEntryMs ?? sinceSpinnerStartMs
  const durationText =
    durationMs === undefined
      ? ""
      : formatColoredDuration(durationMs, { hasColor, thresholds })

  const line = pipe(
    filter(not<string>(isEmpty)),
    join(" ")
  )([typeText, `${namespaceText}${message}`, variablesText, durationText])

  if (type !== "error") {
    return line
  }

  const stackLines = Object.values(variables)
    .filter(isErrorShape)
    .flatMap(toStackLines)

  return [line, ...(hasColor ? stackLines.map(toGray) : stackLines)].join("\n")
}

export { formatTextEntry, formatVariables }
