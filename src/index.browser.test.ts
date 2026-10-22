import { deepEqual, equal, match } from "node:assert/strict"
import { afterEach, beforeEach, describe, test } from "node:test"

import { buildLogger } from "./index.browser.js"

type ConsoleMethod = "error" | "warn" | "info" | "debug"

const CONSOLE_METHODS: ConsoleMethod[] = ["error", "warn", "info", "debug"]

let CONSOLE_CALLS: Record<ConsoleMethod, unknown[][]> = {
  error: [],
  warn: [],
  info: [],
  debug: [],
}

const originalConsole = {
  error: console.error,
  warn: console.warn,
  info: console.info,
  debug: console.debug,
}
const originalPerformanceNow = performance.now.bind(performance)

const setNowSequence = (values: number[]): void => {
  let index = 0

  performance.now = () => {
    const value = values[index] ?? values.at(-1)
    index++
    return value ?? 0
  }
}

/** Count the calls per console method, in the order of `CONSOLE_METHODS`. */
const countCalls = (): number[] =>
  CONSOLE_METHODS.map(method => CONSOLE_CALLS[method].length)

beforeEach(() => {
  CONSOLE_CALLS = { error: [], warn: [], info: [], debug: [] }

  for (const method of CONSOLE_METHODS) {
    console[method] = (...logArguments: unknown[]) => {
      CONSOLE_CALLS[method].push(logArguments)
    }
  }
})

afterEach(() => {
  for (const method of CONSOLE_METHODS) {
    console[method] = originalConsole[method]
  }
  performance.now = originalPerformanceNow
})

describe("buildLogger.browser", () => {
  test("given [text format] should [write a styled header and the variables as an object]", () => {
    const logger = buildLogger({
      namespace: "web/app",
      level: "debug",
      format: "text",
    })

    logger.info("Loaded", { route: "/home" })

    const [firstCall] = CONSOLE_CALLS.info
    if (firstCall === undefined) {
      throw new Error("Missing console.info call")
    }

    const [header, , , , , , variables] = firstCall

    if (typeof header !== "string") {
      throw new TypeError("Missing header")
    }

    match(header, /%cINF%c %cweb\/app%c: Loaded%c /)
    equal((variables as { route: string }).route, "/home")
  })

  test("given [JSON format] should [write the entry as an object with a top-level sinceLastCall]", () => {
    const logger = buildLogger({
      namespace: "web/app",
      level: "debug",
      format: "json",
    })

    logger.info("Loaded", { route: "/home" })

    const [firstCall] = CONSOLE_CALLS.info
    if (firstCall === undefined) {
      throw new Error("Missing console.info call")
    }

    const [entry] = firstCall as [
      {
        level: string
        namespace: string
        message: string
        sinceLastCall: string
        vars: { route: string }
      },
    ]

    equal(entry.level, "info")
    equal(entry.namespace, "web/app")
    equal(entry.message, "Loaded")
    equal(entry.vars.route, "/home")
    match(entry.sinceLastCall, /ms|s|m/)
  })

  test("given [each method] should [write with the console method of its type]", () => {
    const logger = buildLogger({ namespace: "web/app", level: "debug" })

    logger.error("Failed")
    logger.warn("Stale")
    logger.info("Loaded")
    logger.success("Saved")
    logger.debug("Cache miss")

    // error, warn, info (info and success), debug
    deepEqual(countCalls(), [1, 1, 2, 1])
  })

  test("given [a debug call at info level] should [measure sinceLastCall from the previous written entry]", () => {
    setNowSequence([0, 100, 400])

    const logger = buildLogger({
      namespace: "web/app",
      level: "info",
      format: "text",
    })

    logger.debug("Hidden debug")
    logger.info("Visible info")

    deepEqual(countCalls(), [0, 0, 1, 0])

    const [firstCall] = CONSOLE_CALLS.info
    if (firstCall === undefined) {
      throw new Error("Missing console.info call")
    }

    const [header] = firstCall
    if (typeof header !== "string") {
      throw new TypeError("Missing header")
    }

    match(header, /Visible info%c 100ms$/)
  })

  test("given [warning level] should [write the tadaa banner with console.info]", () => {
    const logger = buildLogger({
      namespace: "web/app",
      level: "warning",
      format: "text",
    })

    logger.tadaa({
      title: "Session ready",
      message: "MCP connected",
      note: "Open /chat",
    })

    deepEqual(countCalls(), [0, 0, 1, 0])

    const [firstCall] = CONSOLE_CALLS.info
    if (firstCall === undefined) {
      throw new Error("Missing console.info call")
    }

    const [header] = firstCall
    equal(header, "TADAA! web/app: Session ready")
  })
})
