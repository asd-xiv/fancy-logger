import { buildLogger } from "@asd14/fancy-logger/node"

const logger = buildLogger({ namespace: "sync", level: "warn" })

logger.info("This entry is hidden")
logger.warn("One user is stale", { userId: "usr_12" })
logger.error("Sync failed", { reason: "timeout" })
