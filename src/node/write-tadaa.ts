import { combine, fgGray } from "@asd14/node-utils/colors"
import { icons } from "@asd14/node-utils/terminal"

import type { FancyFormat } from "../const.js"
import { write } from "../utils/runtime.js"
import { maxLineLength } from "../utils/string.js"

type TadaaInput = {
  title: string
  message?: string
  note?: string
}

type WriteNodeTadaaOptions = {
  input: TadaaInput
  namespace: string
  format: FancyFormat
  output: "stderr" | "stdout"
  hasColor: boolean
}

/**
 * Write a `tadaa` banner: a bordered block in text format, one `success` entry
 * in JSON format. No `level` guard applies.
 */
const writeNodeTadaa = ({
  input: { title, message = "", note = "" },
  namespace,
  format,
  output,
  hasColor,
}: WriteNodeTadaaOptions): void => {
  if (format === "json") {
    const entry = {
      level: "success",
      namespace,
      message: `TADAA! ${title}`,
      timestamp: new Date().toISOString(),
      vars: {
        message,
        note,
      },
    }

    write(output, JSON.stringify(entry) + "\n")
    return
  }

  const termWidth = process.stdout.columns || 80
  const contentLength = Math.max(
    title.length,
    maxLineLength(message),
    maxLineLength(note)
  )

  const borderWidth = Math.min(termWidth, contentLength + 25)
  const borderText = "═".repeat(borderWidth)
  const border = hasColor ? combine("fgCyan", "bold")(borderText) : borderText
  const star = hasColor ? combine("fgYellow", "bold")(icons.star) : icons.star
  const titleText = hasColor ? combine("fgGreen", "bold")(title) : title
  const label = hasColor ? combine("fgWhite", "bold")("TADAA!") : "TADAA!"
  const pointer = hasColor
    ? combine("fgCyan", "bold")(icons.pointer)
    : icons.pointer

  const lines = [
    border,
    `${star} ${label} ${star} ${titleText}`,
    message.length !== 0 && `${pointer} ${message}`,
    note.length !== 0 &&
      (hasColor ? `${pointer} ${fgGray(note)}` : `${pointer} ${note}`),
    border,
    "",
  ].filter((line: string | false) => line !== false)

  write(output, lines.join("\n"))
}

export { writeNodeTadaa }
export type { WriteNodeTadaaOptions, TadaaInput }
