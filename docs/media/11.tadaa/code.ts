import { buildLogger } from "@asd14/fancy-logger/node"

const logger = buildLogger({ namespace: "import/users" })

logger.tadaa({
  title: "User import finished",
  message: "Successfully imported 3 users",
  note: "Processed 5/5, row warnings: 1, errors: 1",
})
