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
}

/**
 * Write a `tadaa` banner: a header plus `{ message, note }` in text format, one
 * `success` entry in JSON format, both through `console.info`. No `level` guard
 * applies.
 */
const writeBrowserTadaa = ({
  input: { title, message = "", note = "" },
  namespace,
  format,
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

    console.info(entry)
    return
  }

  console.info(`TADAA! ${namespace}: ${title}`, {
    message,
    note,
  })
}

export { writeBrowserTadaa }
export type { TadaaInput }
