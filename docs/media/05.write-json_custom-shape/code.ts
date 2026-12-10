import { buildLogger, type FancyLogEntry } from "@asd14/fancy-logger/node"

const LAMBDA_LEVELS = {
  error: "ERROR",
  warn: "WARN",
  info: "INFO",
  success: "INFO",
  debug: "DEBUG",
}

const jsonLogger = buildLogger({
  namespace: "sync",
  format: "json",
  toJsonEntry: ({ type, namespace, message, variables }: FancyLogEntry) => ({
    timestamp: new Date().toISOString(),
    level: LAMBDA_LEVELS[type],
    message,
    logger: namespace,
    vars: variables,
  }),
})

jsonLogger.info("Start sync", { batch: 1, source: "crm" })
