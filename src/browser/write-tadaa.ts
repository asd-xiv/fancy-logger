import type { FancyFormat } from "../const.js"

type TadaaInput = {
  title: string
  message?: string
  note?: string
}

type WriteBrowserTadaaOptions = {
  input: TadaaInput
  namespace: string
  format: FancyFormat
  output: "stderr" | "stdout"
}

/**
 * Write a `tadaa` banner: a header plus `{ message, note }` in text format, one
 * `success` entry in JSON format. No `level` guard applies.
 */
const writeBrowserTadaa = ({
  input: { title, message = "", note = "" },
  namespace,
  format,
  output,
}: WriteBrowserTadaaOptions): void => {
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

    if (output === "stderr") {
      console.error(entry)
      return
    }

    console.log(entry)
    return
  }

  const write = output === "stderr" ? console.error : console.log

  write(`TADAA! ${namespace}: ${title}`, {
    message,
    note,
  })
}

export { writeBrowserTadaa }
export type { TadaaInput }
