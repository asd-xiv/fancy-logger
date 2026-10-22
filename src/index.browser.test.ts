import { equal, match } from "node:assert/strict"
import { afterEach, beforeEach, describe, test } from "node:test"

import { buildLogger } from "./index.browser.js"

let LOG_ARGS: unknown[][] = []
let ERROR_ARGS: unknown[][] = []

const originalConsoleLog = console.log
const originalConsoleError = console.error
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
  LOG_ARGS = []
  ERROR_ARGS = []

  console.log = (...logArguments: unknown[]) => {
    LOG_ARGS.push(logArguments)
  }

  console.error = (...logArguments: unknown[]) => {
    ERROR_ARGS.push(logArguments)
  }
})

afterEach(() => {
  console.log = originalConsoleLog
  console.error = originalConsoleError
  performance.now = originalPerformanceNow
})

describe("buildLogger.browser", () => {
  test("given [text format] should [write a styled header and the variables as an object]", () => {
    const logger = buildLogger({
      namespace: "web/app",
      level: "debug",
      format: "text",
      output: "stdout",
    })

    logger.info("Loaded", { route: "/home" })

    const [firstCall] = LOG_ARGS
    if (firstCall === undefined) {
      throw new Error("Missing console.log call")
    }

    const [template, , , , , , payload] = firstCall

    if (typeof template !== "string") {
      throw new TypeError("Missing header")
    }

    match(template, /%cINF%c %cweb\/app%c: Loaded%c /)

    const outputPayload = payload as { route: string }
    equal(outputPayload.route, "/home")
  })

  test("given [JSON format] should [write the entry as an object with a top-level sinceLastCall]", () => {
    const logger = buildLogger({
      namespace: "web/app",
      level: "debug",
      format: "json",
      output: "stdout",
    })

    logger.info("Loaded", { route: "/home" })

    const [firstCall] = LOG_ARGS
    if (firstCall === undefined) {
      throw new Error("Missing console.log call")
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

  test("given [stderr output] should [write with console.error]", () => {
    const logger = buildLogger({
      namespace: "web/app",
      level: "debug",
      format: "text",
      output: "stderr",
    })

    logger.error("Request failed", { status: 500 })

    equal(LOG_ARGS.length, 0)
    equal(ERROR_ARGS.length, 1)
  })

  test("given [a debug call at info level] should [measure sinceLastCall from the previous printed entry]", () => {
    setNowSequence([0, 100, 400])

    const logger = buildLogger({
      namespace: "web/app",
      level: "info",
      format: "text",
      output: "stdout",
    })

    logger.debug("Hidden debug")
    logger.info("Visible info")

    equal(LOG_ARGS.length, 1)

    const [firstCall] = LOG_ARGS
    if (firstCall === undefined) {
      throw new Error("Missing console.log call")
    }

    const [template] = firstCall
    if (typeof template !== "string") {
      throw new TypeError("Missing header")
    }

    match(template, /Visible info%c 100ms$/)
  })

  test("given [stderr output] should [write the tadaa banner with console.error]", () => {
    const logger = buildLogger({
      namespace: "web/app",
      level: "info",
      format: "text",
      output: "stderr",
    })

    logger.tadaa({
      title: "Session ready",
      message: "MCP connected",
      note: "Open /chat",
    })

    equal(LOG_ARGS.length, 0)
    equal(ERROR_ARGS.length, 1)

    const [firstCall] = ERROR_ARGS
    if (firstCall === undefined) {
      throw new Error("Missing console.error call")
    }

    const [headline] = firstCall
    equal(headline, "TADAA! web/app: Session ready")
  })

  test("given [warning level] should [print the tadaa banner]", () => {
    const logger = buildLogger({
      namespace: "web/app",
      level: "warning",
      format: "text",
      output: "stdout",
    })

    logger.tadaa({
      title: "Always print",
    })

    equal(LOG_ARGS.length, 1)

    const [firstCall] = LOG_ARGS
    if (firstCall === undefined) {
      throw new Error("Missing console.log call")
    }

    const [headline] = firstCall
    equal(headline, "TADAA! web/app: Always print")
  })
})
