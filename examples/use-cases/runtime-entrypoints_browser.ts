import { buildLogger } from "../../src/index.browser.js"

const logger = buildLogger({
  namespace: "web/app",
})

logger.info("UI ready")
