import { equal, match, throws } from "node:assert/strict"
import { afterEach, beforeEach, describe, test } from "node:test"

import type { FancyFormat, FancyLevel } from "./const.js"
import { canShowAnimation, canShowColor } from "./const.js"
import { buildLogger } from "./index.node.js"

let STDERR_OUTPUT: string[] = []

const originalStderrWrite = process.stderr.write.bind(process.stderr)
const originalPerformanceNow = performance.now.bind(performance)

const setNowSequence = (values: number[]): void => {
  let index = 0

  performance.now = () => {
    const value = values[index] ?? values.at(-1)
    index++
    return value ?? 0
  }
}

beforeEach(() => {
  STDERR_OUTPUT = []

  const writeMock: typeof process.stderr.write = chunk => {
    STDERR_OUTPUT.push(
      typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf8")
    )

    return true
  }

  process.stderr.write = writeMock
})

afterEach(() => {
  process.stderr.write = originalStderrWrite
  performance.now = originalPerformanceNow
})

describe("buildLogger.sinceLastCall", () => {
  test("given [text format] should [end each entry with sinceLastCall]", () => {
    const logger = buildLogger({
      namespace: "test",
      level: "debug",
      format: "text",
    })

    logger.debug("First call")
    logger.debug("Second call")

    const output = STDERR_OUTPUT.join("")

    match(output, /DBG test: First call .*ms/)
    match(output, /DBG test: Second call .*ms/)
    equal(/\(\d+ms\)/.test(output), false)
    equal(output.includes("sinceLastCall="), false)
  })

  test("given [JSON format] should [add sinceLastCall as a top-level key]", () => {
    const logger = buildLogger({
      namespace: "test",
      level: "debug",
      format: "json",
    })

    logger.debug("First call", { step: 1 })

    const [firstLog] = STDERR_OUTPUT
    if (firstLog === undefined) {
      throw new Error("Missing entry")
    }

    const entry = JSON.parse(firstLog) as {
      vars: {
        step: number
        sinceLastCall?: string
      }
      sinceLastCall: string
    }

    equal(entry.vars.step, 1)
    equal(entry.vars.sinceLastCall, undefined)
    match(entry.sinceLastCall, /ms|s|m/)
    equal(entry.sinceLastCall.includes("("), false)
  })

  test("given [a debug call at info level] should [measure sinceLastCall from the previous written entry]", () => {
    setNowSequence([0, 100, 400])

    const logger = buildLogger({
      namespace: "test",
      level: "info",
      format: "text",
    })

    logger.debug("Hidden debug")
    logger.info("Visible info")

    const output = STDERR_OUTPUT.join("")

    equal(output.includes("Hidden debug"), false)
    match(output, /INF test: Visible info .*100ms/)
  })
})

describe("buildLogger.redactor", () => {
  test("given [a redactor] should [redact the variables of a debug entry]", () => {
    const logger = buildLogger({
      namespace: "test",
      level: "debug",
      format: "json",
      redactor: input => ({ ...input, token: "[REDACTED]" }),
    })

    logger.debug("Debug entry", { token: "secret" })

    const [firstLog] = STDERR_OUTPUT
    if (firstLog === undefined) {
      throw new Error("Missing entry")
    }

    const entry = JSON.parse(firstLog) as {
      vars: { token: string }
    }

    equal(entry.vars.token, "[REDACTED]")
  })
})

describe("buildLogger.tadaa", () => {
  test("given [a logger] should [have a tadaa method]", () => {
    const logger = buildLogger({ namespace: "test" })

    equal(typeof logger.tadaa, "function")
  })

  test("given [text format] should [write the tadaa banner with title, message and note]", () => {
    const logger = buildLogger({
      namespace: "test",
      level: "info",
      format: "text",
    })

    logger.tadaa({
      title: "MCP Server Running",
      message: "http://localhost:3000/mcp",
      note: "Connect your MCP client",
    })

    const output = STDERR_OUTPUT.join("")

    match(output, /TADAA!/)
    match(output, /MCP Server Running/)
    match(output, /http:\/\/localhost:3000\/mcp/)
    match(output, /Connect your MCP client/)
  })

  test("given [warning level] should [write the tadaa banner]", () => {
    const logger = buildLogger({
      namespace: "test",
      level: "warning",
      format: "text",
    })

    logger.tadaa({
      title: "Always print",
    })

    const output = STDERR_OUTPUT.join("")

    match(output, /TADAA!/)
    match(output, /Always print/)
  })

  test("given [JSON format] should [write the tadaa banner as one success entry]", () => {
    const logger = buildLogger({
      namespace: "test",
      level: "info",
      format: "json",
    })

    logger.tadaa({
      title: "MCP Server Running",
      message: "http://localhost:3000/mcp",
      note: "Connect your MCP client",
    })

    equal(STDERR_OUTPUT.length, 1)

    const [firstLog] = STDERR_OUTPUT
    if (firstLog === undefined) {
      throw new Error("Missing entry")
    }

    const entry = JSON.parse(firstLog) as {
      level: string
      namespace: string
      message: string
      vars: { message: string; note: string }
    }

    equal(entry.level, "success")
    equal(entry.namespace, "test")
    equal(entry.message, "TADAA! MCP Server Running")
    equal(entry.vars.message, "http://localhost:3000/mcp")
    equal(entry.vars.note, "Connect your MCP client")
  })
})

describe("buildLogger.color", () => {
  const COLOR_CODE = /\u001B\[/
  const isOriginalTTY = process.stderr.isTTY
  const originalEnvironment = { ...process.env }

  /**
   * Set the inputs `canShowColor` and `canShowAnimation` read: `isTTY` of
   * stderr and NO_COLOR. Drop CI and NODE_ENV, and set TERM to a value that is
   * not `dumb`, so the tests give the same result in CI and on a local machine.
   */
  const setTerminal = ({
    isTTY,
    noColor,
  }: {
    isTTY: boolean | undefined
    noColor?: string
  }): void => {
    // Node sets no `isTTY` on a stream that is not a terminal, so `undefined`
    // is the real value there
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
      value: isOriginalTTY,
      configurable: true,
    })
    process.env = { ...originalEnvironment }
  })

  test("given [stderr that is not a terminal] should [write no color codes]", () => {
    setTerminal({ isTTY: undefined })
    const logger = buildLogger({ namespace: "test" })

    logger.info("Ready", { port: 8080 })

    equal(COLOR_CODE.test(STDERR_OUTPUT.join("")), false)
  })

  test("given [NO_COLOR on a terminal] should [write no color codes]", () => {
    setTerminal({ isTTY: true, noColor: "1" })
    const logger = buildLogger({ namespace: "test" })

    logger.info("Ready", { port: 8080 })

    equal(COLOR_CODE.test(STDERR_OUTPUT.join("")), false)
  })

  test("given [NO_COLOR on a terminal] should [turn off color but keep the animation]", () => {
    setTerminal({ isTTY: true, noColor: "1" })

    equal(canShowColor(), false)
    equal(canShowAnimation(), true)
  })

  test("given [a terminal] should [write color codes]", () => {
    setTerminal({ isTTY: true })
    const logger = buildLogger({ namespace: "test" })

    logger.info("Ready", { port: 8080 })

    match(STDERR_OUTPUT.join(""), COLOR_CODE)
  })

  test("given [JSON format on a terminal] should [write the spinner stop entry without color codes]", () => {
    setTerminal({ isTTY: true })
    const logger = buildLogger({
      namespace: "test",
      format: "json",
    })

    const task = logger.spinner.start("Sync users", {
      context: { batch: 1 },
      total: 1,
    })
    task.tick("error")
    task.stop()

    // JSON escapes the escape byte, so check the parsed fields
    const stopLine = STDERR_OUTPUT.at(-1)
    if (stopLine === undefined) {
      throw new Error("Missing entry")
    }
    const { message, sinceLastCall } = JSON.parse(stopLine) as {
      message: string
      sinceLastCall: string
    }

    equal(COLOR_CODE.test(message), false)
    equal(COLOR_CODE.test(sinceLastCall), false)
  })
})

describe("buildLogger.options", () => {
  test("given [level warn from a JS caller] should [write warning entries and hide info entries]", () => {
    const logger = buildLogger({
      namespace: "test",
      level: "warn" as FancyLevel,
    })

    logger.warn("Stale")
    logger.info("Hidden")

    const output = STDERR_OUTPUT.join("")

    match(output, /WRN test: Stale/)
    equal(output.includes("Hidden"), false)
  })

  test("given [level error] should [write a success entry]", () => {
    const logger = buildLogger({
      namespace: "test",
      level: "error",
    })

    logger.warn("Hidden")
    logger.success("Done")

    const output = STDERR_OUTPUT.join("")

    match(output, /SUC test: Done/)
    equal(output.includes("Hidden"), false)
  })

  test("given [an unknown level] should [throw in buildLogger]", () => {
    throws(
      () => buildLogger({ namespace: "test", level: "verbose" as FancyLevel }),
      /Unknown log level "verbose"/
    )
  })

  test("given [an unknown format] should [throw in buildLogger]", () => {
    throws(
      () => buildLogger({ namespace: "test", format: "xml" as FancyFormat }),
      /Unknown format "xml"/
    )
  })
})
