[![CI](https://github.com/asd-xiv/fancy-logger/actions/workflows/release.yml/badge.svg)](https://github.com/asd-xiv/fancy-logger/actions/workflows/release.yml)
[![npm version](https://img.shields.io/npm/v/@asd14/fancy-logger.svg)](https://www.npmjs.com/package/@asd14/fancy-logger)

# @asd14/fancy-logger

> Colored text logs for people, JSON logs for pipelines, in Node and the browser

**Time since the previous entry**  
Each text entry shows the time since the previous entry, in green, yellow or red

**Text or JSON**  
One option, `format`, picks colored text or one JSON object per entry

**Redaction**  
A `redactor` function rewrites the variables before the logger writes them

**Spinner with stats**  
A Node spinner counts successes, warnings and errors, and returns them on stop

![Demo of @asd14/fancy-logger in a terminal](docs/media/demo.gif)

<!--
The demo plays the specimen in examples/demo.ts. Record it again when the text
format changes.
-->

> [!IMPORTANT]  
> `@asd14/fancy-logger` needs Node `>=22`.

## Table of contents

<!-- vim-markdown-toc GFM -->

- [Quick Start](#quick-start)
  - [Log in the browser](#log-in-the-browser)
- [Vocabulary](#vocabulary)
- [How to](#how-to)
  - [Write JSON for a log pipeline](#write-json-for-a-log-pipeline)
  - [Hide entries by type](#hide-entries-by-type)
  - [Redact secrets](#redact-secrets)
  - [Show the progress of a long task](#show-the-progress-of-a-long-task)
  - [Turn off color](#turn-off-color)
- [References](#references)
  - [`buildLogger`](#buildlogger)
  - [Logger methods](#logger-methods)
    - [`error`, `warn`, `info`, `success`, `debug`](#error-warn-info-success-debug)
    - [`tadaa`](#tadaa)
    - [`spinner`](#spinner)
  - [Environment variables](#environment-variables)
- [Changelog](#changelog)
- [License](#license)

<!-- vim-markdown-toc -->

<!--
Order this README by three principles. Each settles one decision:

- **Pain relief**, the order of sections. The section that relieves the most
  pain for the least reading comes first
- **Progressive disclosure**, the depth of a section. A section uses only what
  the sections above it showed
- **Colocation**, the place of a fact. A caveat sits on the option or method it
  limits

Each section is one Diátaxis type (https://diataxis.fr):
- Quick Start -> Tutorial
- How to -> How-to guides
- Vocabulary and References -> Reference

Each How to with a script shows the code of that script in examples/use-cases/.
Update both together.
Each screenshot in docs/media/use-cases/ shows the terminal output of the
script with the same name, `_` written as `-`. Take it again when the script
changes.
-->

## Quick Start

1. **Install**

   ```sh
   npm install @asd14/fancy-logger
   npm install yocto-spinner    # optional, animates the Node spinner
   ```

2. **Build a logger**

   ```ts
   import { buildLogger } from "@asd14/fancy-logger/node"

   const logger = buildLogger({ namespace: "jobs/import" })

   logger.info("Worker ready")
   ```

3. **Run it**

   ```text
   INF jobs/import: Worker ready 0.24ms
   ```

   The entry holds the [type](#vocabulary), eg. `INF`, the namespace, the
   message and the time since the previous entry.

   Specimen:
   [`runtime-entrypoints_node.ts`](examples/use-cases/runtime-entrypoints_node.ts)

   ![Terminal output of runtime-entrypoints_node.ts](docs/media/use-cases/runtime-entrypoints-node.png)

### Log in the browser

Import from `/browser`. It takes the same options and has the same methods,
without the spinner. It writes to `stdout` by default and reads no environment
variables.

```ts
import { buildLogger } from "@asd14/fancy-logger/browser"

const logger = buildLogger({ namespace: "web/app" })

logger.info("UI ready")
```

The browser logger writes to the console and colors text entries with CSS.

Specimen:
[`runtime-entrypoints_browser.ts`](examples/use-cases/runtime-entrypoints_browser.ts)

## Vocabulary

<!--
Keep Vocabulary after Quick Start since the reader has no context to place
the definitions in.
-->

| Term          | Means                                                                                                                            |
| :------------ | :------------------------------------------------------------------------------------------------------------------------------- |
| **Entry**     | One message and its variables, as a logger writes them: text or a JSON object                                                    |
| **Type**      | The kind of entry: `error`, `warning`, `info`, `success` or `debug`. Text entries show it as `ERR`, `WRN`, `INF`, `SUC` or `DBG` |
| **Level**     | The option that picks which types a logger writes                                                                                |
| **Namespace** | The name before the message of each entry                                                                                        |
| **Variables** | The object a method takes after the message                                                                                      |
| **Output**    | The stream a logger writes to: `stderr` or `stdout`                                                                              |

## How to

<!--
Each ### names a pain as the task that relieves it. Order the guides by how
early the Quick Start reader has the pain.
-->

### Write JSON for a log pipeline

Set `format` to `json`. In Node, `LOG_FORMAT=json` in the environment sets the
same default. The script writes one text entry and one JSON entry:

```ts
import { buildLogger } from "@asd14/fancy-logger/node"

const textLogger = buildLogger({
  namespace: "sync",
  format: "text",
  output: "stderr",
})

const jsonLogger = buildLogger({
  namespace: "sync",
  format: "json",
  output: "stdout",
})

textLogger.info("Start sync", { batch: 1, source: "crm" })
jsonLogger.info("Start sync", { batch: 1, source: "crm" })
```

```text
INF sync: Start sync batch=1 source=crm 0.26ms
```

```json
{
  "level": "info",
  "namespace": "sync",
  "message": "Start sync",
  "timestamp": "2026-10-22T15:40:04.875Z",
  "vars": { "batch": 1, "source": "crm" },
  "sinceLastCall": "0.76ms"
}
```

The Node logger writes each entry as one line. The example above shows it
expanded.

> [!NOTE]  
> The `level` field holds the [type](#vocabulary) of the entry, not the level of
> the logger.

Specimen:
[`text-and-json-output.ts`](examples/use-cases/text-and-json-output.ts)

![Terminal output of text-and-json-output.ts](docs/media/use-cases/text-and-json-output.png)

### Hide entries by type

Set `level`. The logger writes the types in the row of its level, and
`success` at every level:

| Level            | Writes                              |
| :--------------- | :---------------------------------- |
| `error`          | `error`                             |
| `warning`        | `error`, `warning`                  |
| `info` (default) | `error`, `warning`, `info`          |
| `debug`          | `error`, `warning`, `info`, `debug` |

```ts
import { buildLogger } from "@asd14/fancy-logger/node"

const logger = buildLogger({ namespace: "sync", level: "warning" })

logger.info("This line is hidden")
logger.warn("One user is stale", { userId: "usr_12" })
logger.error("Sync failed", { reason: "timeout" })
```

```text
WRN sync: One user is stale userId=usr_12 0.25ms
ERR sync: Sync failed reason=timeout 0.55ms
```

Specimen: [`level-gating.ts`](examples/use-cases/level-gating.ts)

![Terminal output of level-gating.ts](docs/media/use-cases/level-gating.png)

### Redact secrets

Pass a `redactor`. It gets the variables of each entry and returns the variables
to write:

```ts
import { buildLogger } from "@asd14/fancy-logger/node"

const redactVariables = (input: Record<PropertyKey, unknown>) => ({
  ...input,
  token: "[REDACTED]",
  password: "[REDACTED]",
})

const logger = buildLogger({
  namespace: "auth",
  redactor: redactVariables,
})

logger.info("Login request", {
  email: "jane@acme.test",
  token: "tenant-token-123",
  password: "db-password",
})
```

```text
INF auth: Login request email=jane@acme.test token=[REDACTED] password=[REDACTED] 0.26ms
```

> [!WARNING]  
> The `redactor` does not see the message or the [`tadaa`](#tadaa) input. Keep
> secrets out of both.

Specimen:
[`variable-redaction-hook.ts`](examples/use-cases/variable-redaction-hook.ts)

![Terminal output of variable-redaction-hook.ts](docs/media/use-cases/variable-redaction-hook.png)

### Show the progress of a long task

Start a [`spinner`](#spinner) task, tick it once per item, then stop it:

```ts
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
    logger.warn("Synced with warning", { user, reason: "missing optional phone" })
  }

  if (outcome === "error") {
    logger.error("Sync failed", { user, reason: "timeout" })
  }
}

const stats = task.stop()

logger.info("Sync stats", stats)
```

On a terminal with `yocto-spinner` installed, the animation updates in place.
The entry that `stop` writes replaces it:

```text
WRN sync/users: Synced with warning user=user-2 reason=missing optional phone 842ms
ERR sync/users: Sync failed user=user-3 reason=timeout 421ms
ERR sync/users: Sync users…done file=users.csv [3/3: ✔1 ⚠1 ✘1] 1.26s
INF sync/users: Sync stats processedCount=3 expectedTotalCount=3 successCount=1 warningCount=1 errorCount=1 elapsedMs=1263.76 1.47ms
```

The stop entry takes the worst outcome as its type, here `error`.

Specimen:
[`node-spinner-with-stats.ts`](examples/use-cases/node-spinner-with-stats.ts)

![Terminal output of node-spinner-with-stats.ts](docs/media/use-cases/node-spinner-with-stats.png)

### Turn off color

Set `NO_COLOR` to any non-empty value:

```sh
NO_COLOR=1 node app.js
```

The Node logger also writes no color when:

- `format` is `json`
- `CI` is non-empty
- `NODE_ENV` contains `production`
- the [output](#vocabulary) is not a terminal, eg. a pipe or a file

Each Node logger checks only its own output. `node app.js 2> app.log` turns off
color for a logger on `stderr`, the default. A logger on `stdout` keeps color.

> [!NOTE]  
> The browser logger ignores these variables. It always colors text entries with
> CSS.

## References

### `buildLogger`

Build a logger. Both import paths, `/node` and `/browser`, export it.

```text
buildLogger({
  namespace,
  [level],
  [format],
  [output],
  [thresholds],
  [redactor],
})
```

- `namespace: string`
  - The name before the message of each entry
- `level: "error" | "warning" | "info" | "debug"` (default: `info`)
  - The types the logger writes, see
    [Hide entries by type](#hide-entries-by-type)
  - Node reads the default from [`LOG_LEVEL`](#environment-variables)
  - `tadaa` and `spinner` write at any level
  - Any case, or a short form: `err`, `warn` or `wrn`, `inf`, `dbg`. With an
    unknown value, `buildLogger` throws
- `format: "text" | "json"` (default: `text`)
  - Node reads the default from [`LOG_FORMAT`](#environment-variables)
  - Any case. With an unknown value, `buildLogger` throws
  - The browser logger passes each JSON entry to the console as an object, not
    as a string
- `output: "stderr" | "stdout"` (default: `stderr` in Node, `stdout` in the
  browser)
  - The browser logger calls `console.log` for `stdout` and `console.error` for
    `stderr`
- `thresholds: { good: number; meh: number }` (default:
  `{ good: 100, meh: 500 }`)
  - Milliseconds that color the time at the end of each text entry, and the
    elapsed time of the spinner
  - Below `good` is green, below `meh` is yellow, the rest is red
- `redactor: (variables) => variables` (default: none)
  - Rewrites the variables of each entry and each spinner context
  - Gets and returns a `Record<PropertyKey, unknown>`
  - Does not see the message, the spinner message or the `tadaa` input

### Logger methods

#### `error`, `warn`, `info`, `success`, `debug`

Write one entry of a type.

```text
logger.<method>(message, [variables])
```

- `message: string`
- `variables: Record<string, unknown>` (default: `{}`)
  - Node text entries write each one as `name=value`. Browser text entries pass
    the object to the console, after the time
  - JSON entries write them under `vars`
- `warn` writes the `warning` type. The other methods write the type of their
  name
- `success` writes at every [level](#hide-entries-by-type), the others only at
  the levels that allow their type

Node text entries end with the time since the previous entry of these five
methods, eg. `0.24ms`, `842ms`, `1.26s` or `1m 5s`. Browser text entries show it
before the variables. JSON entries carry it as `sinceLastCall`.

- The first entry counts from `buildLogger`
- A hidden entry does not restart the count
- `tadaa` and `spinner` do not restart the count

#### `tadaa`

Write a banner, eg. when a long job finishes.

```text
logger.tadaa({ title, [message], [note] })
```

- `title: string`
- `message: string` (default: `""`)
- `note: string` (default: `""`)
  - Node text shows it in gray when color is on

```ts
import { buildLogger } from "@asd14/fancy-logger/node"

const logger = buildLogger({ namespace: "import/users" })

logger.tadaa({
  title: "User import finished",
  message: "Successfully imported 3 users",
  note: "Processed 5/5, row warnings: 1, errors: 1",
})
```

- In Node text, two borders surround the lines. Each border is as wide as the
  content plus 25 columns, at most the width of the terminal, or 80 columns when
  `stdout` is not a terminal
- In browser text, one `TADAA! <namespace>: <title>` line and an object with
  `message` and `note`
- In JSON, a `success` entry with the message `TADAA! <title>`, `message` and
  `note` under `vars`, and no `sinceLastCall`

#### `spinner`

Node only. Track a task that processes many items.

```text
logger.spinner.start(message, { [context], [total], [stopLabel] }) → task
  task.setCurrent([context])
  task.tick([outcome])
  task.stop({ [label], [context] }) → stats
```

- `start`
  - `context: Record<string, unknown>` (default: `{}`)
    - The spinner shows these variables on each update and on the stop entry
  - `total: number`
    - The expected item count. The progress shows `[2/3]` with it, `[2]` without
      it
  - `stopLabel: string` (default: `done`)
    - The word after the message on the stop entry, eg. `Sync users…done`
- `setCurrent`
  - `context: Record<string, unknown>` (default: `{}`)
    - Variables of the current item. Each call replaces the previous ones
- `tick`
  - `outcome: "success" | "warn" | "error"` (default: `success`)
  - Counts one item. After the first `warn` or `error`, the progress shows each
    non-zero count, eg. `[3/3: ✔1 ⚠1 ✘1]`
- `stop`
  - `label: string` (default: `stopLabel`)
  - `context: Record<string, unknown>` (default: `{}`)
    - Variables added to the `start` context on the stop entry
  - Writes one entry. Its type is `error` if any tick was `error`, else
    `warning` if any tick was `warn`, else `success`
  - The entry ends with the time since `start`, not the time since the previous
    entry
  - Returns the stats:

    - `processedCount`: the tick count
    - `expectedTotalCount`: `total`, or `undefined`
    - `successCount`, `warningCount`, `errorCount`: the tick count per outcome
    - `elapsedMs`: the time since `start`, rounded to 2 decimals

The spinner animates only when [color](#turn-off-color) is on for the output and
`yocto-spinner` is installed. Otherwise `start` writes one `info` entry,
`setCurrent` and `tick` write nothing, and `stop` writes the stop entry.

> [!NOTE]  
> `yocto-spinner` draws the animation on `stderr`, also when `output` is
> `stdout`.

### Environment variables

The browser logger reads none of them.

- `LOG_LEVEL`
  - The default of [`level`](#buildlogger)
  - `/node` reads it once, when you import it
- `LOG_FORMAT`
  - The default of [`format`](#buildlogger)
  - `/node` reads it once, when you import it
- `NO_COLOR`, `CI`, `NODE_ENV`
  - Turn off color, see [Turn off color](#turn-off-color)
  - The Node logger reads them on each `buildLogger` call

## Changelog

See [releases](https://github.com/asd-xiv/fancy-logger/releases).

## License

MIT
