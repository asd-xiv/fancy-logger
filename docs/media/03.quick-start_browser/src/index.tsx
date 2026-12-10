import { buildLogger } from "@asd14/fancy-logger/browser"

const logger = buildLogger({ namespace: "web/app" })

logger.info("UI ready")
