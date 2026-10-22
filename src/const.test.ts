import { equal, throws } from "node:assert/strict"
import { describe, test } from "node:test"

import { parseFormat, parseLevel } from "./const.js"

describe("parseLevel", () => {
  test("given [a level in any case] should [return it in lowercase]", () => {
    equal(parseLevel("DEBUG"), "debug")
  })

  test("given [a short form in any case, as lib.sh reads it] should [return its level]", () => {
    equal(parseLevel("err"), "error")
    equal(parseLevel("WARN"), "warning")
    equal(parseLevel("wrn"), "warning")
    equal(parseLevel("inf"), "info")
    equal(parseLevel("DBG"), "debug")
  })

  test("given [an unknown level] should [throw and name it]", () => {
    throws(() => parseLevel("verbose"), /Unknown log level "verbose"/)
  })

  test("given [success, a type and not a level] should [throw]", () => {
    throws(() => parseLevel("success"), /Unknown log level "success"/)
  })
})

describe("parseFormat", () => {
  test("given [a format in any case] should [return it in lowercase]", () => {
    equal(parseFormat("JSON"), "json")
  })

  test("given [an unknown format] should [throw and name it]", () => {
    throws(() => parseFormat("xml"), /Unknown format "xml"/)
  })
})
