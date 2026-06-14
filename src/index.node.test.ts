import { equal, match } from "node:assert/strict"
import { afterEach, beforeEach, describe, test } from "node:test"

import { buildLogger } from "./index.node.js"

let STDOUT_OUTPUT: string[] = []

const originalStdoutWrite = process.stdout.write.bind(process.stdout)

beforeEach(() => {
  STDOUT_OUTPUT = []

  const writeMock: typeof process.stdout.write = chunk => {
    STDOUT_OUTPUT.push(
      typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf8")
    )

    return true
  }

  process.stdout.write = writeMock
})

afterEach(() => {
  process.stdout.write = originalStdoutWrite
})

describe("buildLogger.tadaa", () => {
  test("exposes the tadaa method", () => {
    const logger = buildLogger({ namespace: "test", output: "stdout" })

    equal(typeof logger.tadaa, "function")
  })

  test("prints a tadaa banner at info level in text format", () => {
    const logger = buildLogger({
      namespace: "test",
      level: "info",
      format: "text",
      output: "stdout",
    })

    logger.tadaa({
      title: "MCP Server Running",
      message: "http://localhost:3000/mcp",
      note: "Connect your MCP client",
    })

    const output = STDOUT_OUTPUT.join("")

    match(output, /TADAA!/)
    match(output, /MCP Server Running/)
    match(output, /http:\/\/localhost:3000\/mcp/)
    match(output, /Connect your MCP client/)
  })

  test("skips tadaa output at warning level", () => {
    const logger = buildLogger({
      namespace: "test",
      level: "warning",
      format: "text",
      output: "stdout",
    })

    logger.tadaa({
      title: "This should not print",
    })

    equal(STDOUT_OUTPUT.length, 0)
  })

  test("emits one success log entry in json format", () => {
    const logger = buildLogger({
      namespace: "test",
      level: "info",
      format: "json",
      output: "stdout",
    })

    logger.tadaa({
      title: "MCP Server Running",
      message: "http://localhost:3000/mcp",
      note: "Connect your MCP client",
    })

    equal(STDOUT_OUTPUT.length, 1)

    const [firstLog] = STDOUT_OUTPUT
    if (firstLog === undefined) {
      throw new Error("Missing log entry")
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
