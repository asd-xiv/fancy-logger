import { setTimeout as sleep } from "node:timers/promises"

import { buildLogger } from "@asd14/fancy-logger/node"
import {
  IMPORT_REQUIRED_COLUMNS,
  IMPORT_ROWS,
  IMPORT_SOURCE_FILE,
} from "./code.fixtures.js"

const logger = buildLogger({
  namespace: "import/users",
  level: "debug",
  format: "text",
  thresholds: { good: 80, meh: 200 },
  redactor: (value, path) =>
    path.at(-1) === "token" || path.at(-1) === "password"
      ? "[REDACTED]"
      : value,
})

logger.info("Read CSV", {
  file: IMPORT_SOURCE_FILE,
  rows: IMPORT_ROWS.length,
  token: "tenant-token-123",
})
await sleep(500)

logger.debug("Load destination", {
  orgId: "acme",
  password: "db-password",
})
await sleep(600)

logger.warn("Preflight warning", {
  detail: "1 row missing optional phone",
})
await sleep(500)

logger.success("Preflight complete", {
  requiredColumns: IMPORT_REQUIRED_COLUMNS,
})
await sleep(550)

const task = logger.spinner.start("Import users", {
  context: { file: IMPORT_SOURCE_FILE },
  total: IMPORT_ROWS.length,
})

for (const row of IMPORT_ROWS) {
  task.setCurrent({ line: row.line, email: row.email })
  await sleep(1300)
  task.tick(row.outcome)

  if (row.outcome === "success") {
    continue
  }

  if (row.outcome === "warn") {
    logger.warn("Imported with warning", {
      line: row.line,
      email: row.email,
      reason: "missing optional phone",
    })
    continue
  }

  logger.error("Rejected row", {
    line: row.line,
    email: row.email,
    reason: "invalid email",
  })
}

await sleep(800)
const stats = task.stop()

await sleep(600)
logger.tadaa({
  title: "User import finished",
  message: `Successfully imported ${stats.successCount} users`,
  note:
    `Processed ${stats.processedCount}/${stats.expectedTotalCount}, ` +
    `row warnings: ${stats.warnCount}, errors: ${stats.errorCount}`,
})
