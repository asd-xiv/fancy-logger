import { setTimeout as sleep } from "node:timers/promises"

import { buildLogger } from "@asd14/fancy-logger/node"

const logger = buildLogger({ namespace: "sync/users" })

const USERS = [
  { user: "user-1", outcome: "success" },
  { user: "user-2", outcome: "warn" },
  { user: "user-3", outcome: "error" },
] as const

const task = logger.spinner.start("Sync users", {
  context: { file: "users.csv" },
  total: USERS.length,
})

for (const { user, outcome } of USERS) {
  task.setCurrent({ user })
  await sleep(420)
  task.tick(outcome)

  if (outcome === "warn") {
    logger.warn("Synced with warning", {
      user,
      reason: "missing optional phone",
    })
  }

  if (outcome === "error") {
    logger.error("Sync failed", { user, reason: "timeout" })
  }
}

const stats = task.stop()

logger.info("Sync stats", stats)
