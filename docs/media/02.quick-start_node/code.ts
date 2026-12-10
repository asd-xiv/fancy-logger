import { buildLogger } from "@asd14/fancy-logger/node"

const logger = buildLogger({ namespace: "jobs/import" })

logger.info("Worker ready")
