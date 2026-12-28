import { filter, join, map, max } from "@asd14/m/array"
import { not, pipe } from "@asd14/m/function"
import { isEmpty, split } from "@asd14/m/string"

import { style } from "./utils/terminal.js"
import type { TadaaInput } from "#self/utils/entry.ts"

/**
 * The icons of the banner, and their fallbacks for a terminal that cannot
 * show Unicode, from [figures](https://github.com/sindresorhus/figures) (MIT).
 */
const ICONS = {
  main: { star: "★", pointer: "❯" },
  fallback: { star: "✶", pointer: ">" },
}

/** The color of each part of the banner. */
const TADAA_PARTS_TO_COLOR_FN = {
  border: style(["cyan", "bold"]),
  star: style(["yellow", "bold"]),
  label: style(["white", "bold"]),
  title: style(["green", "bold"]),
  pointer: style(["cyan", "bold"]),
  note: style("gray"),
}

type TadaaPart = keyof typeof TADAA_PARTS_TO_COLOR_FN

/**
 * Format a `tadaa` banner as text: the lines between two borders. Each border
 * is as wide as the content plus 25 columns, at most `columns`.
 */
const formatTadaaText = (
  { title, message = "", note = "" }: TadaaInput,
  {
    hasColor,
    hasUnicode,
    columns,
  }: { hasColor: boolean; hasUnicode: boolean; columns: number }
): string => {
  const icons = hasUnicode ? ICONS.main : ICONS.fallback
  const longestLineLength =
    pipe(
      join("\n"),
      split("\n"),
      map(line => line.length),
      max
    )([title, message, note]) ?? 0

  const stylePart = (part: TadaaPart, text: string): string =>
    hasColor ? TADAA_PARTS_TO_COLOR_FN[part](text) : text

  const borderWidth = Math.min(columns, longestLineLength + 25)
  const border = stylePart("border", "═".repeat(borderWidth))
  const star = stylePart("star", icons.star)
  const pointer = stylePart("pointer", icons.pointer)

  const lines = [
    border,
    `${star} ${stylePart("label", "TADAA!")} ${star} ${stylePart("title", title)}`,
    message === "" ? "" : `${pointer} ${message}`,
    note === "" ? "" : `${pointer} ${stylePart("note", note)}`,
    border,
  ]

  return `${pipe(filter(not<string>(isEmpty)), join("\n"))(lines)}\n`
}

export { formatTadaaText }
