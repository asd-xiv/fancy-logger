import { deepEqual } from "node:assert/strict"
import { afterEach, describe, test } from "node:test"

import type { WriteEntryFn } from "./entry.js"
import { buildLogMethods } from "./log-methods.js"

const originalPerformanceNow = performance.now.bind(performance)

/** Set the time `performance.now` returns, until the next call of `setNow`. */
const setNow = (ms: number): void => {
  performance.now = () => ms
}

afterEach(() => {
  performance.now = originalPerformanceNow
})

describe("utils/log-methods :: buildLogMethods :: edge", () => {
  test("given [a debug call at info level] should [measure sinceLastEntryMs from the previous written entry]", () => {
    const entries: Parameters<WriteEntryFn>[0][] = []

    setNow(0)
    const log = buildLogMethods({
      level: "info",
      writeEntry: entry => {
        entries.push(entry)
      },
    })

    setNow(100)
    log.info("First info")
    setNow(250)
    log.debug("Hidden debug")
    setNow(400)
    log.info("Second info")

    deepEqual(entries, [
      {
        type: "info",
        message: "First info",
        variables: {},
        sinceLastEntryMs: 100,
      },
      {
        type: "info",
        message: "Second info",
        variables: {},
        sinceLastEntryMs: 300,
      },
    ])
  })
})
