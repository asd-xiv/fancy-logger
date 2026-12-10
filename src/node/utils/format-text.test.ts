import { equal } from "node:assert/strict"
import { describe, test } from "node:test"

import { formatTextEntry, formatVariables } from "./format-text.js"
import { DEFAULT_THRESHOLDS } from "../../utils/duration.js"
import type { FancyLogEntry } from "../../utils/entry.js"

// An error as `toLogValue` returns it
const userIdError = {
  name: "TypeError",
  message: "Bad user id: 42",
  stack:
    "TypeError: Bad user id: 42\n    at findUser (/app/src/users.ts:4:9)\n    at charge (/app/src/billing.ts:7:7)\n… [553 more characters]",
}

const formatPlainEntry = (entry: FancyLogEntry): string =>
  formatTextEntry(entry, { hasColor: false, thresholds: DEFAULT_THRESHOLDS })

describe("node/utils/format-text :: formatVariables :: edge", () => {
  test("given [an undefined variable] should [leave it out, as JSON does]", () => {
    equal(
      formatVariables({ count: undefined, total: 3 }, { hasColor: false }),
      "total=3"
    )
  })
})

describe("node/utils/format-text :: formatTextEntry :: valid", () => {
  test("given [an error entry with an error variable] should [show name: message on the line, and the stack under it]", () => {
    equal(
      formatPlainEntry({
        type: "error",
        namespace: "billing",
        message: "Could not charge",
        variables: { orderId: 7, error: userIdError },
        sinceLastEntryMs: 2,
      }),
      [
        "ERR billing: Could not charge orderId=7 error=TypeError: Bad user id: 42 2ms",
        "    at findUser (/app/src/users.ts:4:9)",
        "    at charge (/app/src/billing.ts:7:7)",
        "    … [553 more characters]",
      ].join("\n")
    )
  })

  test("given [an error with a cause] should [show the cause and its stack under Caused by]", () => {
    const error = {
      ...userIdError,
      stack:
        "TypeError: Bad user id: 42\n    at findUser (/app/src/users.ts:4:9)",
      cause: {
        name: "Error",
        message: "Not a UUID",
        stack: "Error: Not a UUID\n    at findUser (/app/src/users.ts:4:54)",
      },
    }

    equal(
      formatPlainEntry({
        type: "error",
        namespace: "billing",
        message: "Could not charge",
        variables: { error },
      }),
      [
        "ERR billing: Could not charge error=TypeError: Bad user id: 42",
        "    at findUser (/app/src/users.ts:4:9)",
        "  Caused by: Error: Not a UUID",
        "    at findUser (/app/src/users.ts:4:54)",
      ].join("\n")
    )
  })

  test("given [a warn entry with an error variable] should [show only name: message]", () => {
    equal(
      formatPlainEntry({
        type: "warn",
        namespace: "billing",
        message: "Retrying",
        variables: { attempt: 2, error: userIdError },
      }),
      "WRN billing: Retrying attempt=2 error=TypeError: Bad user id: 42"
    )
  })
})

describe("node/utils/format-text :: formatTextEntry :: edge", () => {
  test("given [an error with an empty message] should [show only its name, as Error.prototype.toString does]", () => {
    equal(
      formatPlainEntry({
        type: "error",
        namespace: "billing",
        message: "Could not charge",
        variables: {
          error: {
            name: "Error",
            message: "",
            stack: "Error\n    at charge (/app/src/billing.ts:7:7)",
          },
        },
      }),
      [
        "ERR billing: Could not charge error=Error",
        "    at charge (/app/src/billing.ts:7:7)",
      ].join("\n")
    )
  })
})
