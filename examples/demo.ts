import {
  IMPORT_REQUIRED_COLUMNS,
  IMPORT_ROWS,
  IMPORT_SOURCE_FILE,
} from "./demo.fixtures.js"
import { redactSensitiveVariables, sleep } from "./demo.helpers.js"
import { buildLogger } from "../src/index.node.js"

const logger = buildLogger({
  namespace: "import/users",
  level: "debug",
  format: "text",
  output: "stdout",
  thresholds: { good: 80, meh: 200 },
  redactor: redactSensitiveVariables,
})

logger.info("Read CSV", {
  file: IMPORT_SOURCE_FILE,
  rows: IMPORT_ROWS.length,
  token: "tenant-token-123",
})
await sleep(556)

logger.debug("Load destination", {
  orgId: "acme",
  password: "db-password",
})
await sleep(644)

logger.warn("Preflight warning", {
  detail: "1 row missing optional phone",
})
await sleep(585)

logger.success("Preflight complete", {
  requiredColumns: IMPORT_REQUIRED_COLUMNS,
})
await sleep(527)

const task = logger.spinner.start("Import users", {
  context: { file: IMPORT_SOURCE_FILE },
  total: IMPORT_ROWS.length,
})

for (const row of IMPORT_ROWS) {
  task.setCurrent({ line: row.line, email: row.email })
  await sleep(1053)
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

await sleep(644)
const stats = task.stop()

await sleep(410)
logger.tadaa({
  title: "User import finished",
  message: `Successfully imported ${stats.successCount} users`,
  note:
    `Processed ${stats.processedCount}/${stats.expectedTotalCount}, ` +
    `row warnings: ${stats.warningCount}, errors: ${stats.errorCount}`,
})
