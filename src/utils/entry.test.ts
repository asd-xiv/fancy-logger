import { deepEqual, equal, match } from "node:assert/strict"
import { describe, test } from "node:test"

import { toJsonEntry } from "./entry.js"

describe("utils/entry :: toJsonEntry :: valid", () => {
  test("given [a warn entry] should [start with @timestamp, level and message, and write the namespace]", () => {
    const jsonEntry = toJsonEntry({
      type: "warn",
      namespace: "sync/users",
      message: "One user is stale",
      variables: { userId: "usr_12" },
    })

    deepEqual(Object.keys(jsonEntry).slice(0, 3), [
      "@timestamp",
      "level",
      "message",
    ])
    match(jsonEntry["@timestamp"], /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/)
    equal(jsonEntry.level, "warn")
    equal(jsonEntry.message, "One user is stale")
    equal(jsonEntry.namespace, "sync/users")
    deepEqual(jsonEntry.vars, { userId: "usr_12" })
    equal(jsonEntry.type, undefined)
  })

  test("given [a success entry] should [write level info and type success]", () => {
    const { level, type } = toJsonEntry({
      type: "success",
      namespace: "test",
      message: "Done",
      variables: {},
    })

    equal(level, "info")
    equal(type, "success")
  })

  test("given [sinceLastEntryMs] should [write it as a number, rounded to 2 decimals, next to vars]", () => {
    const jsonEntry = toJsonEntry({
      type: "debug",
      namespace: "test",
      message: "First call",
      variables: { step: 1 },
      sinceLastEntryMs: 12.34567,
    })

    equal(jsonEntry.sinceLastEntryMs, 12.35)
    deepEqual(jsonEntry.vars, { step: 1 })
  })

  test("given [sinceSpinnerStartMs] should [write it in vars, rounded to 2 decimals]", () => {
    const jsonEntry = toJsonEntry({
      type: "success",
      namespace: "test",
      message: "Sync users…done",
      variables: { batch: 1 },
      sinceSpinnerStartMs: 1263.894,
    })

    deepEqual(jsonEntry.vars, { batch: 1, sinceSpinnerStartMs: 1263.89 })
    equal("sinceLastEntryMs" in jsonEntry, false)
  })
})
