import { buildLogger } from "../../src/index.node.js"

const logger = buildLogger({
  namespace: "sync",
  level: "warning",
  output: "stdout",
})

logger.info("This entry is hidden")
logger.warn("One user is stale", { userId: "usr_12" })
logger.error("Sync failed", { reason: "timeout" })
