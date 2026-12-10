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
})

describe("index.browser :: buildLogger :: valid", () => {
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

  test("given [defaultVariables] should [pass them in the variables object, before the call's variables]", () => {
    const logger = buildLogger({
      namespace: "web/app",
      format: "text",
      defaultVariables: { conversationId: "c_42" },
    })

    logger.info("Loaded", { route: "/home" })

    deepEqual(CONSOLE_CALLS.info[0]?.at(-1), {
      conversationId: "c_42",
      route: "/home",
    })
  })

  test("given [a redactor] should [redact the call and the default variables]", () => {
    const logger = buildLogger({
      namespace: "web/app",
      format: "text",
      defaultVariables: { app: "crm", apiKey: "k_1" },
      redactor: (value, path) =>
        path.at(-1) === "apiKey" || path.at(-1) === "token"
          ? "[REDACTED]"
          : value,
    })

    logger.info("Loaded", { token: "t_1" })

    deepEqual(CONSOLE_CALLS.info[0]?.at(-1), {
      app: "crm",
      apiKey: "[REDACTED]",
      token: "[REDACTED]",
    })
  })

  test("given [a custom toJsonEntry] should [pass its object to the console]", () => {
    const logger = buildLogger({
      namespace: "web/app",
      format: "json",
      toJsonEntry: ({ type, message }) => ({ severity: type, message }),
    })

    logger.warn("Slow route")

    deepEqual(CONSOLE_CALLS.warn, [
      [{ severity: "warn", message: "Slow route" }],
    ])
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
})

describe("index.browser :: buildLogger :: edge", () => {
  test("given [text format and no variables] should [write only the header and its styles]", () => {
    const logger = buildLogger({ namespace: "web/app", format: "text" })

    logger.info("Loaded")

    const [firstCall] = CONSOLE_CALLS.info

    equal(firstCall?.length, 6)
  })

  test("given [warn level] should [write the tadaa banner with console.info]", () => {
    const logger = buildLogger({
      namespace: "web/app",
      level: "warn",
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
