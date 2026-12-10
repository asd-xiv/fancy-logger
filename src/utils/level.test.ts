import { equal, throws } from "node:assert/strict"
import { describe, test } from "node:test"

import { parseLevel } from "./level.js"

describe("utils/level :: parseLevel :: valid", () => {
  test("given [a level in any case] should [return it in lowercase]", () => {
    equal(parseLevel("DEBUG"), "debug")
  })

  test("given [a short form in any case, as lib.sh reads it] should [return its level]", () => {
    equal(parseLevel("err"), "error")
    equal(parseLevel("WARN"), "warn")
    equal(parseLevel("wrn"), "warn")
    equal(parseLevel("inf"), "info")
    equal(parseLevel("DBG"), "debug")
  })

  test("given [warning, the long form lib.sh reads] should [return warn]", () => {
    equal(parseLevel("warning"), "warn")
  })
})

describe("utils/level :: parseLevel :: invalid", () => {
  test("given [an unknown level] should [throw and name it]", () => {
    throws(() => parseLevel("verbose"), /Unknown log level "verbose"/)
  })

  test("given [success, a type and not a level] should [throw]", () => {
    throws(() => parseLevel("success"), /Unknown log level "success"/)
  })
})
