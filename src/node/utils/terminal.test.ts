import { equal } from "node:assert/strict"
import { afterEach, describe, test } from "node:test"

import { canShowAnimation, canShowColor, style } from "./terminal.js"

const IS_ORIGINAL_TTY = process.stderr.isTTY
const originalEnvironment = { ...process.env }

/**
 * Set the inputs `canShowColor` and `canShowAnimation` read: `isTTY` of stderr
 * and NO_COLOR. Drop CI and NODE_ENV, and set TERM to a value that is not
 * `dumb`, so the tests give the same result in CI and on a local machine.
 */
const setTerminal = ({
  isTTY,
  noColor,
}: {
  isTTY: boolean | undefined
  noColor?: string
}): void => {
  Object.defineProperty(process.stderr, "isTTY", {
    value: isTTY,
    configurable: true,
  })
  delete process.env["CI"]
  delete process.env["NODE_ENV"]
  delete process.env["NO_COLOR"]
  process.env["TERM"] = "xterm-256color"
  if (noColor !== undefined) {
    process.env["NO_COLOR"] = noColor
  }
}

afterEach(() => {
  Object.defineProperty(process.stderr, "isTTY", {
    value: IS_ORIGINAL_TTY,
    configurable: true,
  })
  process.env = { ...originalEnvironment }
})

describe("node/utils/terminal :: style :: valid", () => {
  test("given [one format] should [wrap the text in its escape codes]", () => {
    equal(style("green")("842ms"), "\u001B[32m842ms\u001B[39m")
  })

  test("given [a list of formats] should [wrap the text in each escape code, in order]", () => {
    equal(
      style(["yellow", "bold"])("WRN"),
      "\u001B[33m\u001B[1mWRN\u001B[22m\u001B[39m"
    )
  })
})

describe("node/utils/terminal :: canShowColor :: edge", () => {
  test("given [NO_COLOR on a terminal] should [return false]", () => {
    setTerminal({ isTTY: true, noColor: "1" })

    equal(canShowColor(), false)
  })
})

describe("node/utils/terminal :: canShowAnimation :: edge", () => {
  test("given [NO_COLOR on a terminal] should [return true, as NO_COLOR turns off only color]", () => {
    setTerminal({ isTTY: true, noColor: "1" })

    equal(canShowAnimation(), true)
  })
})
