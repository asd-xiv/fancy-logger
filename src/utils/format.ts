/** Format of the entries: text or JSON. */
type FancyFormat = "text" | "json"

/** The format of a logger when nothing sets one. */
const DEFAULT_FORMAT: FancyFormat = "text"

const isFormat = (input: string): input is FancyFormat =>
  input === "text" || input === "json"

/**
 * Read a format name in any case.
 *
 * @throws When the name is not a format
 */
const parseFormat = (input: string): FancyFormat => {
  const format = input.toLowerCase()

  if (!isFormat(format)) {
    throw new Error(`Unknown format "${input}". Use text or json`)
  }

  return format
}

export { DEFAULT_FORMAT, parseFormat }
export type { FancyFormat }
