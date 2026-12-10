import { styleText } from "node:util"

// Check the terminal when `buildLogger` runs, not when the module loads, so a
// value set after the import counts, eg. by a `.env` loader

/** A format name of `styleText`, eg. `"red"`, or a list of them. */
type StyleFormat = Parameters<typeof styleText>[0]

/**
 * Build a function that styles a text for a terminal, eg. its color, its
 * background or its weight, with `styleText` of `node:util`.
 *
 * It adds the escape codes even when the stream cannot show them. The caller
 * decides when to style, eg. with `canShowColor()`.
 *
 * @example
 * style(["yellow", "bold"])("WRN")
 * // => "\u001B[33m\u001B[1mWRN\u001B[22m\u001B[39m"
 *
 * style("bgRed")("ERR")
 * // => "\u001B[41mERR\u001B[49m"
 */
const style =
  (format: StyleFormat) =>
  (text: string): string =>
    styleText(format, text, { validateStream: false })

/**
 * Tell if stderr, where the Node logger writes, can show color. Return false
 * when NO_COLOR is non-empty, CI is non-empty, NODE_ENV contains `production`,
 * or stderr is not a terminal.
 */
const canShowColor = (): boolean =>
  !process.env["NO_COLOR"] &&
  !process.env["CI"] &&
  !process.env["NODE_ENV"]?.includes("production") &&
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- a stream that is not a terminal has no `isTTY`, despite its type
  (process.stderr.isTTY ?? false)

/**
 * Tell if stderr can show an animation: stderr is a terminal, TERM is not
 * `dumb` and CI is not set.
 * `yocto-spinner` makes the same check, so it never falls back to one line per
 * update. NO_COLOR turns off color, not the animation.
 */
const canShowAnimation = (): boolean =>
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- a stream that is not a terminal has no `isTTY`, despite its type
  (process.stderr.isTTY ?? false) &&
  process.env["TERM"] !== "dumb" &&
  !("CI" in process.env)

/**
 * Tell if the terminal can show Unicode icons, eg. `★`. Outside Windows, every
 * terminal can, except the Linux kernel console. On Windows, only the
 * terminals known to, eg. Windows Terminal or VS Code.
 *
 * A copy of [is-unicode-supported](https://github.com/sindresorhus/is-unicode-supported)
 * (MIT).
 */
const canShowUnicode = (): boolean => {
  const { TERM, TERM_PROGRAM } = process.env

  if (process.platform !== "win32") {
    return TERM !== "linux"
  }

  return (
    Boolean(process.env["WT_SESSION"]) || // Windows Terminal
    Boolean(process.env["TERMINUS_SUBLIME"]) || // Terminus (<0.2.27)
    process.env["ConEmuTask"] === "{cmd::Cmder}" || // ConEmu and cmder
    TERM_PROGRAM === "Terminus-Sublime" ||
    TERM_PROGRAM === "vscode" ||
    TERM === "xterm-256color" ||
    TERM === "alacritty" ||
    TERM === "rxvt-unicode" ||
    TERM === "rxvt-unicode-256color" ||
    process.env["TERMINAL_EMULATOR"] === "JetBrains-JediTerm"
  )
}

export { canShowAnimation, canShowColor, canShowUnicode, style }
