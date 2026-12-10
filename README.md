[![CI](https://github.com/asd-xiv/fancy-logger/actions/workflows/main.yml/badge.svg)](https://github.com/asd-xiv/fancy-logger/actions/workflows/main.yml)
[![npm version](https://img.shields.io/npm/v/@asd14/fancy-logger.svg)](https://www.npmjs.com/package/@asd14/fancy-logger)

# @asd14/fancy-logger

> A logger for Node and the browser: colored text people can read, or JSON log
> pipelines can parse

**Time since the previous entry**\
Each text entry shows the time since the previous entry, in green, yellow or red

**Text or JSON**\
One option, `format`, picks colored text or one JSON object per entry

**Errors with their stack**\
An `error` entry shows the stack of each error variable, then of each cause

**Redaction**\
A `redactor` function hides secrets in the variables of each entry, at any depth

**Spinner with stats**\
A Node spinner counts successes, warnings and errors, and returns them on stop

<!-- capture: 01.demo type=gif -->

![Demo - @asd14/fancy-logger](docs/media/01.demo/scene.gif)

## Table of contents

<!-- vim-markdown-toc GFM -->

- [Install](#install)
- [Quick Start](#quick-start)
  - [In Node](#in-node)
  - [In the browser](#in-the-browser)
- [How to](#how-to)
  - [Write JSON for a log pipeline](#write-json-for-a-log-pipeline)
  - [Hide entries by type](#hide-entries-by-type)
  - [Log an error with its stack](#log-an-error-with-its-stack)
  - [Redact secrets](#redact-secrets)
  - [Add the same variables to every entry](#add-the-same-variables-to-every-entry)
  - [Keep large variables short](#keep-large-variables-short)
  - [Show the progress of a long task](#show-the-progress-of-a-long-task)
  - [Turn off color](#turn-off-color)
- [More docs](#more-docs)
- [Develop](#develop)
- [License](#license)

<!-- vim-markdown-toc -->

## Install

```sh
npm install @asd14/fancy-logger
```

> [!IMPORTANT]\
> `@asd14/fancy-logger` needs Node `^26.13.0`

## Quick Start

<!--
Two ways to the first result: a reader builds the Node logger or the browser
logger, not both.
-->

### In Node

1. **Write an entry to stderr**

   Build a logger, then call a log method:

   ```ts capture=02.quick-start_node
   import { buildLogger } from "@asd14/fancy-logger/node"

   const logger = buildLogger({ namespace: "jobs/import" })

   logger.info("Worker ready")
   ```

   ![Write an entry to stderr - @asd14/fancy-logger](docs/media/02.quick-start_node/scene.png)

   The entry shows its type, the namespace, the message, then the time since the
   previous entry. The first entry counts from `buildLogger`.

   > [!IMPORTANT]\
   > The Node logger always writes to `stderr`. Use `2>&1` to merge it into
   > `stdout`, eg. `node app.js 2>&1`

### In the browser

1. **Write an entry to the console**

   Build a logger, then call a log method:

   ```ts capture=03.quick-start_browser
   import { buildLogger } from "@asd14/fancy-logger/browser"

   const logger = buildLogger({ namespace: "web/app" })

   logger.info("UI ready")
   ```

   ![Write an entry to the console - @asd14/fancy-logger](docs/media/03.quick-start_browser/scene.png)

   > [!NOTE]\
   > The browser logger writes each entry with the console method of its type,
   > eg. `console.error` for an `error` entry. `success` entries use
   > `console.info`

## How to

<!--
Each ### names a pain as the task that relieves it. Order the tasks by how
early the Quick Start reader has the pain.
-->

### Write JSON for a log pipeline

Set `format` to `"json"`. In Node, `LOG_FORMAT=json` sets the default:

```ts capture=04.write-json_text-and-json
import { buildLogger } from "@asd14/fancy-logger/node"

const textLogger = buildLogger({
  namespace: "sync",
  format: "text",
})

const jsonLogger = buildLogger({
  namespace: "sync",
  format: "json",
})

textLogger.info("Start sync", { batch: 1, source: "crm" })
jsonLogger.info("Start sync", { batch: 1, source: "crm" })
```

![Write JSON for a log pipeline - @asd14/fancy-logger](docs/media/04.write-json_text-and-json/scene.png)

> [!NOTE]\
> The Node logger writes each JSON entry as one line. The capture wraps the line
> at the width of the terminal

Log platforms read the fields of the default entry with no parser config:
`@timestamp`, `level`, `message`, `namespace`, `type` and `vars`, see
[`JsonEntry`](docs/REFERENCE.md#jsonentry). A platform that reads other field
names, eg. [AWS Lambda][ht-aws-lambda], needs its own shape. Pass `toJsonEntry`:

[ht-aws-lambda]:
  https://docs.aws.amazon.com/lambda/latest/dg/monitoring-cloudwatchlogs-logformat.html

```ts capture=05.write-json_custom-shape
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
```

![Write JSON for a log pipeline, in a custom shape - @asd14/fancy-logger](docs/media/05.write-json_custom-shape/scene.png)

### Hide entries by type

Set `level`. In Node, `LOG_LEVEL` sets the default, eg. `LOG_LEVEL=warn`. The
logger writes the types in the row of its level, and `success` at every level:

| Level            | Writes                           |
| :--------------- | :------------------------------- |
| `error`          | `error`                          |
| `warn`           | `error`, `warn`                  |
| `info` (default) | `error`, `warn`, `info`          |
| `debug`          | `error`, `warn`, `info`, `debug` |

```ts capture=06.hide-entries-by-type
import { buildLogger } from "@asd14/fancy-logger/node"

const logger = buildLogger({ namespace: "sync", level: "warn" })

logger.info("This entry is hidden")
logger.warn("One user is stale", { userId: "usr_12" })
logger.error("Sync failed", { reason: "timeout" })
```

![Hide entries by type - @asd14/fancy-logger](docs/media/06.hide-entries-by-type/scene.png)

### Log an error with its stack

Pass the error as a variable:

```ts capture=07.log-an-error
import { readFileSync } from "node:fs"

import { buildLogger } from "@asd14/fancy-logger/node"

const logger = buildLogger({ namespace: "sync" })

const readConfig = () => {
  try {
    return readFileSync("config.json", "utf8")
  } catch (error) {
    throw new Error("Cannot read the config", { cause: error })
  }
}

try {
  readConfig()
} catch (error) {
  logger.warn("Retry in 5s", { error })
  logger.error("Sync failed", { error })
}
```

![Log an error with its stack - @asd14/fancy-logger](docs/media/07.log-an-error/scene.png)

In Node text:

- An `error` entry writes a stack block under its line: the frames, then
  `Caused by:` for each cause, in gray
- The other methods show an error variable only as its first line, eg.
  `Error: Cannot read the config`
- The logger cuts each stack to `maxStringLength` characters, at a line break,
  see [Keep large variables short](#keep-large-variables-short)

In Node JSON, an error variable becomes an object: its `name`, `message`,
`stack`, each other own key, eg. `code`, and its `cause`.

The browser logger passes the error to the console as it is.

### Redact secrets

Pass a `redactor`. The logger calls it on each value of the variables, the
parent before its children, with the path to the value, eg.
`["db", "password"]`. Return the value to write:

```ts capture=08.redact-secrets
import { buildLogger } from "@asd14/fancy-logger/node"

const logger = buildLogger({
  namespace: "auth",
  redactor: (value, path) =>
    path.at(-1) === "password" ? "[REDACTED]" : value,
})

logger.info("Login request", {
  email: "jane@acme.test",
  password: "user-password",
  db: { host: "db.acme.test", password: "db-password" },
})
```

![Redact secrets - @asd14/fancy-logger](docs/media/08.redact-secrets/scene.png)

- At the root, `path` is `[]` and `value` is the whole variables object. Return
  an object there
- Return `undefined` to leave the key out of the entry. The browser console
  still shows the key, as `undefined`
- The redactor gets each value as logged, before the logger converts it, eg. an
  `Error` or a `Map`
- The redactor sees the variables, the `defaultVariables`, the spinner context,
  and the `message` and `note` of `tadaa`

> [!WARNING]\
> The redactor never sees an entry's message, a spinner message or a `tadaa`
> title. You write those yourself, so keep secrets out of them

> [!NOTE]\
> In Node, a `Map` with only string keys becomes an object. Any other `Map`
> becomes `[key, value]` pairs, so its `path` holds no key name, eg.
> `["map", 0, 0]` is the first key. The same `Map` variable can switch between
> the 2 shapes as its key types change
>
> In the browser, the logger keeps the values as they are. The redactor gets a
> `Map`, a `Set`, an `Error`, a `Date` or a class instance as a whole, and never
> the values inside it

### Add the same variables to every entry

Pass `defaultVariables`. Every entry of the logger contains them, and a call's
variable of the same name wins:

```ts
import { buildLogger } from "@asd14/fancy-logger/node"

const logger = buildLogger({
  namespace: "billing",
  defaultVariables: { region: "eu-west-1", version: "2.4.0" },
})

logger.info("Invoice sent", { invoiceId: "inv_7" })
// => INF billing: Invoice sent region=eu-west-1 version=2.4.0 invoiceId=inv_7 0.2ms
logger.warn("Card expires soon", { customerId: "cus_3" })
// => WRN billing: Card expires soon region=eu-west-1 version=2.4.0 customerId=cus_3 0.95ms
```

The spinner entries and the JSON `tadaa` entry contain them too. The text
`tadaa` banner shows only its title, message and note.

### Keep large variables short

The Node logger cuts the variables of each entry to 4 limits, so one entry stays
short in a terminal and small in a log platform. Pass a limit to update it:

```ts
import { buildLogger } from "@asd14/fancy-logger/node"

const logger = buildLogger({
  namespace: "sync",
  maxDepth: 2,
  maxItems: 3,
  maxStringLength: 20,
})

logger.info("Batch read", {
  ids: [1, 2, 3, 4, 5],
  note: "Users exported from the CRM at 09:00",
  user: { team: { id: 7 } },
})
// => INF sync: Batch read ids=[1,2,3,"… 2 more items"] note=Users exported from … [16 more characters] user={"team":"[Object: 1 key]"} 0.16ms
```

| Option            | Default | Description                                                                    |
| :---------------- | ------: | :----------------------------------------------------------------------------- |
| `maxDepth`        |     `5` | How many levels of arrays and objects to keep in the variables of an entry     |
| `maxItems`        |   `100` | The most items of an array, and keys of an object, to keep                     |
| `maxStringLength` |   `250` | The most characters of a string to keep                                        |
| `maxValues`       |  `1000` | The most keys and items to keep in the variables of an entry, over every level |

`buildLogger` throws a `RangeError` on a limit that is not an integer of 1 or
more.

The browser logger has no limits. It passes the values as they are, so the
devtools can expand them.

### Show the progress of a long task

Start a spinner task, tick it once per item, then stop it:

```ts capture=09.progress-long-task type=gif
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
```

![Show the progress of a long task - @asd14/fancy-logger](docs/media/09.progress-long-task/scene.gif)

> [!NOTE]\
> The animation needs a terminal. In CI, or when `stderr` is not a terminal, the
> task writes one entry at `start` and one at `stop`

In JSON, each entry of the task has a plain message, eg. `"Sync users…done"`.
Its `vars` contain the context and the counts, see
[`logger.spinner.start`](docs/REFERENCE.md#loggerspinnerstart).

### Turn off color

Set `NO_COLOR` to any non-empty value:

```sh
NO_COLOR=1 node app.js
```

The Node logger also writes no color when:

- `format` is `json`
- `CI` is non-empty
- `NODE_ENV` contains `production`
- `stderr` is not a terminal, eg. `node app.js 2> app.log`

> [!NOTE]\
> The browser logger ignores these variables. It always colors text entries with
> CSS

## More docs

- **Reference**: every function, type and environment variable, in
  [docs/REFERENCE.md](docs/REFERENCE.md)
- **Decisions**: why the code is this way, in
  [docs/DECISIONS.md](docs/DECISIONS.md)
- **Release history**: what each version added, fixed and removed, in
  [GitHub releases](https://github.com/asd-xiv/fancy-logger/releases)
- **Migrations**: how to update your code for each major version, in
  [docs/migrations/](docs/migrations/)

## Develop

```text
src/
├── index.node.ts       # buildLogger for Node
├── index.browser.ts    # buildLogger for the browser
├── node/               # Node only: spinner, tadaa banner, text format, limits
├── browser/utils/      # browser only: console arguments
└── utils/              # both: levels, formats, durations, entries, log methods
docs/
├── REFERENCE.md        # every function, type and environment variable
├── DECISIONS.md        # decisions
├── migrations/         # one guide per major version
├── .capture-terminal/  # scripts that capture the doc examples
└── media/<use-case>/   # the code and the capture of each doc example
```

| Script                   | Does                                                       |
| :----------------------- | :--------------------------------------------------------- |
| `npm run build`          | Build `dist/` with swc and tsc                             |
| `npm run lint`           | Lint with ESLint                                           |
| `npm run typecheck`      | Check the types of the code, the tests and the other files |
| `npm run unit-test`      | Run the unit tests                                         |
| `npm run coverage`       | Run the unit tests, fail below 100% coverage               |
| `npm run format`         | Fix what ESLint can fix                                    |
| `npm run build:captures` | Capture the doc examples                                   |

`npm run build:captures` writes `scene.png` or `scene.gif` in the folder of each
use case that `docs/.capture-terminal/refresh` lists. It needs Sway and
Alacritty, see `capture-terminal --help`. `docs/media/03.quick-start_browser/`
is a browser app. Run its `scene.sh` and save `scene.png` by hand.

## License

MIT
