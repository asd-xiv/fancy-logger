import { deepEqual, doesNotMatch, equal, match } from "node:assert/strict"
import { afterEach, beforeEach, describe, test } from "node:test"

import { buildLogger } from "./index.node.js"

let STDERR_OUTPUT: string[] = []

const COLOR_CODE = /\u001B\[/
const originalStderrWrite = process.stderr.write.bind(process.stderr)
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
  // Node sets no `isTTY` on a stream that is not a terminal, so `undefined` is
  // the real value there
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

/** Parse each JSON line the logger wrote, and return its `vars`. */
const readVariables = (): Record<string, unknown>[] =>
  STDERR_OUTPUT.map(
    line => (JSON.parse(line) as { vars: Record<string, unknown> }).vars
  )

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
  Object.defineProperty(process.stderr, "isTTY", {
    value: IS_ORIGINAL_TTY,
    configurable: true,
  })
  process.env = { ...originalEnvironment }
})

describe("index.node :: buildLogger :: valid", () => {
  test("given [text format] should [end each entry with the time since the previous entry]", () => {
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

  test("given [a custom toJsonEntry] should [write its object for each entry, after the redactor]", () => {
    const logger = buildLogger({
      namespace: "sync",
      format: "json",
      redactor: (value, path) =>
        path.at(-1) === "token" ? "[REDACTED]" : value,
      toJsonEntry: ({ type, message, variables }) => ({
        severity: type.toUpperCase(),
        message,
        labels: variables,
      }),
    })

    logger.warn("Stale", { token: "secret" })
    logger.tadaa({ title: "Done" })

    deepEqual(
      STDERR_OUTPUT.map(line => JSON.parse(line) as unknown),
      [
        {
          severity: "WARN",
          message: "Stale",
          labels: { token: "[REDACTED]" },
        },
        {
          severity: "SUCCESS",
          message: "TADAA! Done",
          labels: { message: "", note: "" },
        },
      ]
    )
  })

  test("given [a redactor] should [redact the variables of a debug entry]", () => {
    const logger = buildLogger({
      namespace: "test",
      level: "debug",
      format: "json",
      redactor: (value, path) =>
        path.at(-1) === "token" ? "[REDACTED]" : value,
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

  test("given [an Error and a Map variable] should [pass the redactor the Error and the Map as they are, then each key of the plain objects they become]", () => {
    const kinds: Record<string, string> = {}
    const logger = buildLogger({
      namespace: "test",
      format: "json",
      redactor: (value, path) => {
        if (path.length === 1 && typeof path[0] === "string") {
          kinds[path[0]] =
            value instanceof Error
              ? "Error"
              : value instanceof Map
                ? "Map"
                : typeof value
        }

        return path.at(-1) === "password" ? "[REDACTED]" : value
      },
    })

    logger.error("Login failed", {
      error: new Error("Bad token"),
      session: new Map([["password", "hunter2"]]),
    })

    const [firstLog] = STDERR_OUTPUT
    if (firstLog === undefined) {
      throw new Error("Missing entry")
    }

    const entry = JSON.parse(firstLog) as {
      vars: { session: { password: string } }
    }

    deepEqual(kinds, { error: "Error", session: "Map" })
    equal(entry.vars.session.password, "[REDACTED]")
  })

  test("given [defaultVariables] should [add them to the vars of each entry, before the call's variables]", () => {
    const logger = buildLogger({
      namespace: "test",
      format: "json",
      defaultVariables: { conversationId: "c_42" },
    })

    logger.info("Turn started", { turnId: "t_7" })
    logger.warn("Slow turn")

    deepEqual(readVariables(), [
      { conversationId: "c_42", turnId: "t_7" },
      { conversationId: "c_42" },
    ])
  })

  test("given [a redactor] should [redact the default variables too]", () => {
    const logger = buildLogger({
      namespace: "test",
      format: "json",
      defaultVariables: { token: "secret" },
      redactor: (value, path) =>
        path.at(-1) === "token" ? "[REDACTED]" : value,
    })

    logger.info("Login")
    logger.tadaa({ title: "Ready" })
    logger.spinner.start("Sync users").stop()

    for (const variables of readVariables()) {
      equal(variables["token"], "[REDACTED]")
    }
  })

  test("given [a spinner task and a tadaa banner] should [add them to the vars of the start, stop and tadaa entries]", () => {
    const logger = buildLogger({
      namespace: "test",
      format: "json",
      defaultVariables: { conversationId: "c_42" },
    })

    logger.spinner.start("Sync users").stop()
    logger.tadaa({ title: "Ready" })

    deepEqual(
      readVariables().map(variables => variables["conversationId"]),
      ["c_42", "c_42", "c_42"]
    )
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

  test("given [text format and a redactor] should [redact the message and the note, not the title]", () => {
    const logger = buildLogger({
      namespace: "test",
      format: "text",
      redactor: value => (typeof value === "string" ? "[REDACTED]" : value),
    })

    logger.tadaa({
      title: "Ready",
      message: "http://localhost:3000",
      note: "token=abc123",
    })

    const output = STDERR_OUTPUT.join("")

    match(output, /Ready/)
    match(output, /\[REDACTED\]/)
    doesNotMatch(output, /localhost|abc123/)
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
      type: string
      message: string
      vars: { message: string; note: string }
    }

    equal(entry.level, "info")
    equal(entry.type, "success")
    equal(entry.namespace, "test")
    equal(entry.message, "TADAA! MCP Server Running")
    equal(entry.vars.message, "http://localhost:3000/mcp")
    equal(entry.vars.note, "Connect your MCP client")
  })

  test("given [JSON format and a spinner task] should [write a plain message, and the context and the counts in vars]", () => {
    const logger = buildLogger({ namespace: "test", format: "json" })

    const task = logger.spinner.start("Sync users", {
      context: { source: "ldap" },
      total: 2,
    })
    task.tick()
    task.stop()

    const stopLine = STDERR_OUTPUT.at(-1)
    if (stopLine === undefined) {
      throw new Error("Missing entry")
    }

    const { message, vars, sinceLastEntryMs } = JSON.parse(stopLine) as {
      message: string
      vars: Record<string, unknown>
      sinceLastEntryMs?: number
    }
    const { sinceSpinnerStartMs, ...taskVariables } = vars

    equal(message, "Sync users…done")
    equal(sinceLastEntryMs, undefined)
    equal(typeof sinceSpinnerStartMs, "number")
    deepEqual(taskVariables, {
      source: "ldap",
      processedCount: 1,
      expectedTotalCount: 2,
      successCount: 1,
      warnCount: 0,
      errorCount: 0,
    })
  })

  test("given [text format and a real Error with a cause] should [write the stack and Caused by under the line]", () => {
    const logger = buildLogger({ namespace: "test", format: "text" })

    logger.error("Login failed", {
      error: new Error("Bad token", { cause: new Error("Expired") }),
    })

    const output = STDERR_OUTPUT.join("")

    match(
      output,
      /^ERR test: Login failed error=Error: Bad token [^\n]+\n {4}at /
    )
    match(output, /\n {2}Caused by: Error: Expired\n {4}at /)
  })

  test("given [a terminal] should [write color codes]", () => {
    setTerminal({ isTTY: true })
    const logger = buildLogger({ namespace: "test" })

    logger.info("Ready", { port: 8080 })

    match(STDERR_OUTPUT.join(""), COLOR_CODE)
  })

  test("given [LOG_LEVEL set after the import] should [use it as the default level]", () => {
    process.env["LOG_LEVEL"] = "warn"

    const logger = buildLogger({ namespace: "test" })

    logger.info("Hidden")
    logger.warn("Stale")

    const output = STDERR_OUTPUT.join("")

    match(output, /WRN test: Stale/)
    equal(output.includes("Hidden"), false)
  })

  test("given [LOG_FORMAT set after the import] should [use it as the default format]", () => {
    process.env["LOG_FORMAT"] = "json"

    const logger = buildLogger({ namespace: "test" })

    logger.info("Ready")

    const { message } = JSON.parse(STDERR_OUTPUT.join("")) as {
      message: string
    }

    equal(message, "Ready")
  })

  test("given [level warn] should [write warn entries and hide info entries]", () => {
    const logger = buildLogger({
      namespace: "test",
      level: "warn",
    })

    logger.warn("Stale")
    logger.info("Hidden")

    const output = STDERR_OUTPUT.join("")

    match(output, /WRN test: Stale/)
    equal(output.includes("Hidden"), false)
  })
})

describe("index.node :: buildLogger :: edge", () => {
  test("given [JSON format, a bigint and a circular variable] should [write each as JSON can]", () => {
    const logger = buildLogger({ namespace: "test", format: "json" })
    const circular: Record<string, unknown> = {}
    circular["self"] = circular

    logger.info("Imported", { rows: 1n, batch: circular })

    deepEqual(readVariables(), [
      { rows: "1", batch: { self: "[Circular: batch]" } },
    ])
  })

  test("given [a call variable with the same name] should [write the call's value in that entry only]", () => {
    const logger = buildLogger({
      namespace: "test",
      format: "json",
      defaultVariables: { conversationId: "c_42" },
    })

    logger.info("Forked", { conversationId: "c_99" })
    logger.info("Turn ended")

    deepEqual(readVariables(), [
      { conversationId: "c_99" },
      { conversationId: "c_42" },
    ])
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

  test("given [warn level] should [write the tadaa banner]", () => {
    const logger = buildLogger({
      namespace: "test",
      level: "warn",
      format: "text",
    })

    logger.tadaa({
      title: "Always print",
    })

    const output = STDERR_OUTPUT.join("")

    match(output, /TADAA!/)
    match(output, /Always print/)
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
    const { message } = JSON.parse(stopLine) as { message: string }

    equal(COLOR_CODE.test(message), false)
  })
})
