import { buildLogger } from "@asd14/fancy-logger/node"

const logger = buildLogger({ namespace: "sync", level: "debug" })

logger.error("Sync failed", { reason: "timeout" })
logger.warn("One user is stale", { userId: "usr_12" })
logger.info("Sync started", { batch: 1 })
logger.success("Sync finished", { users: 42 })
logger.debug("Cache miss", { key: "usr_12" })
