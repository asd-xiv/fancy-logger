# Reference - @asd14/fancy-logger

## Table of contents

<!-- vim-markdown-toc GFM -->

- [Domain Vocabulary](#domain-vocabulary)
- [Functions](#functions)
  - [`buildLogger`, Node](#buildlogger-node)
  - [`buildLogger`, browser](#buildlogger-browser)
  - [`logger.error`, `logger.warn`, `logger.info`, `logger.success`, `logger.debug`](#loggererror-loggerwarn-loggerinfo-loggersuccess-loggerdebug)
  - [`logger.tadaa`](#loggertadaa)
  - [`logger.spinner.start`](#loggerspinnerstart)
  - [`task.setCurrent`](#tasksetcurrent)
  - [`task.tick`](#tasktick)
  - [`task.stop`](#taskstop)
- [Types](#types)
  - [`LoggerFactoryOptions`](#loggerfactoryoptions)
  - [`LogValueLimits`](#logvaluelimits)
  - [`Redactor`](#redactor)
  - [`DurationThresholds`](#durationthresholds)
  - [`LoggerInstance`](#loggerinstance)
  - [`FancyLogEntry`](#fancylogentry)
  - [`JsonEntry`](#jsonentry)
  - [`TadaaInput`](#tadaainput)
  - [`SpinnerTask`](#spinnertask)
  - [`SpinnerStopStats`](#spinnerstopstats)
- [Environment variables](#environment-variables)
  - [`LOG_LEVEL`](#log_level)

<!-- vim-markdown-toc -->

## Domain Vocabulary

| Term            | Means                                                                                                                         |
| :-------------- | :---------------------------------------------------------------------------------------------------------------------------- |
| **Entry**       | One message and its variables, as a logger writes them: text or a JSON object                                                 |
| **Type**        | The kind of entry: `error`, `warn`, `info`, `success` or `debug`. Text entries show it as `ERR`, `WRN`, `INF`, `SUC` or `DBG` |
| **Level**       | The least severe entries to write, eg. `warn` writes `error` and `warn` entries                                               |
| **Namespace**   | The name before the message of each entry, eg. `"jobs/import"`                                                                |
| **Variables**   | The object a log method takes after the message: names to any values                                                          |
| **Log method**  | One of `error`, `warn`, `info`, `success` and `debug`. Each writes one entry of the type of its name                          |
| **Limit**       | One of `maxDepth`, `maxItems`, `maxStringLength` and `maxValues`. Each cuts the variables of an entry in Node                 |
| **Marker**      | The text in place of what a limit cuts, eg. `"… 20 more items"` or `"[Object: 3 keys]"`                                       |
| **Stack block** | The lines under an `error` entry in Node text: the frames of each error variable, then `Caused by:` for each cause            |
| **Banner**      | What `tadaa` writes, eg. when a long job finishes                                                                             |
| **Task**        | What `spinner.start` returns. It counts the items of a long task and shows the progress                                       |
| **Stop entry**  | The entry that `task.stop` writes                                                                                             |

## Functions

### `buildLogger`, Node

Build a logger that writes each entry to stderr: colored text people can read,
or JSON that log pipelines can parse. It also writes a `tadaa` banner, and a
spinner for a long task.

```ts
buildLogger(options: LoggerFactoryOptions): LoggerInstance
```

<details>
<summary>Example, inputs, returns, throws</summary>

```ts
import { buildLogger } from "@asd14/fancy-logger/node"

const logger = buildLogger({ namespace: "jobs/import" })

logger.info("Worker ready")
```

![buildLogger, Node - @asd14/fancy-logger](media/02.quick-start_node/scene.png)

| Name               | Type                                                | Default                     | Description                                                                                                                                                             |
| :----------------- | :-------------------------------------------------- | :-------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `namespace`        | `string`                                            | required                    | The name before the message of each entry, eg. `"jobs/import"`                                                                                                          |
| `level`            | `"error" \| "warn" \| "info" \| "debug"`            | `LOG_LEVEL`, else `"info"`  | The least severe entries to write, eg. `warn` writes `error` and `warn` entries. The logger writes `success` entries, the `tadaa` banner and the spinner at every level |
| `format`           | `"text" \| "json"`                                  | `LOG_FORMAT`, else `"text"` | Write each entry as text for people, or as JSON for log pipelines                                                                                                       |
| `thresholds`       | [`DurationThresholds`](#durationthresholds)         | `{ good: 100, meh: 500 }`   | The times, in milliseconds, that grade a duration, and so pick its color                                                                                                |
| `defaultVariables` | `Record<string, unknown>`                           | `{}`                        | Variables every entry of the logger contains. A call's variable of the same name wins                                                                                   |
| `redactor`         | [`Redactor`](#redactor)                             | none                        | Hide secrets in the variables of each entry, before the logger writes them                                                                                              |
| `toJsonEntry`      | `(entry: FancyLogEntry) => Record<string, unknown>` | [`JsonEntry`](#jsonentry)   | Turn an entry into the object its JSON line contains, in place of the default. The logger calls it only in the JSON format                                              |
| `maxDepth`         | `number`                                            | `5`                         | How many levels of arrays and objects to keep in the variables of an entry. A deeper one becomes a marker, eg. `"[Object: 3 keys]"`                                     |
| `maxItems`         | `number`                                            | `100`                       | The most items of an array, and keys of an object, to keep. The rest become one marker, eg. `"… 20 more items"`                                                         |
| `maxStringLength`  | `number`                                            | `250`                       | The most characters of a string to keep. A marker counts the rest, eg. `"… [40 more characters]"`                                                                       |
| `maxValues`        | `number`                                            | `1000`                      | The most keys and items to keep in the variables of an entry, over every level                                                                                          |

Returns a [`LoggerInstance`](#loggerinstance).

| Throws       | When                                                                                    |
| :----------- | :-------------------------------------------------------------------------------------- |
| `RangeError` | `maxDepth`, `maxItems`, `maxStringLength` or `maxValues` is not an integer of 1 or more |
| `Error`      | `level`, `format`, `LOG_LEVEL` or `LOG_FORMAT` is unknown                               |

`level` and `LOG_LEVEL` take a level name or its other form, in any case, eg.
`WRN` and `warning` as `warn`, see [`LOG_LEVEL`](#log_level). `format` and
`LOG_FORMAT` take a format name in any case.

The limits cut the variables of each entry, so one entry stays short in a
terminal and small in a log platform, see [`LogValueLimits`](#logvaluelimits).

</details>

### `buildLogger`, browser

Build a logger that writes each entry to the console: styled text people can
read, or JSON that log pipelines can parse. It also writes a `tadaa` banner.

```ts
buildLogger(options: LoggerFactoryOptions): LoggerInstance
```

<details>
<summary>Example, inputs, returns, throws</summary>

```ts
import { buildLogger } from "@asd14/fancy-logger/browser"

const logger = buildLogger({ namespace: "web/app" })

logger.info("UI ready")
```

![buildLogger, browser - @asd14/fancy-logger](media/03.quick-start_browser/scene.png)

| Name               | Type                                                | Default                   | Description                                                                                                                                                |
| :----------------- | :-------------------------------------------------- | :------------------------ | :--------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `namespace`        | `string`                                            | required                  | The name before the message of each entry, eg. `"jobs/import"`                                                                                             |
| `level`            | `"error" \| "warn" \| "info" \| "debug"`            | `"info"`                  | The least severe entries to write, eg. `warn` writes `error` and `warn` entries. The logger writes `success` entries and the `tadaa` banner at every level |
| `format`           | `"text" \| "json"`                                  | `"text"`                  | Write each entry as text for people, or as JSON for log pipelines                                                                                          |
| `thresholds`       | [`DurationThresholds`](#durationthresholds)         | `{ good: 100, meh: 500 }` | The times, in milliseconds, that grade a duration, and so pick its color                                                                                   |
| `defaultVariables` | `Record<string, unknown>`                           | `{}`                      | Variables every entry of the logger contains. A call's variable of the same name wins                                                                      |
| `redactor`         | [`Redactor`](#redactor)                             | none                      | Hide secrets in the variables of each entry, before the logger writes them                                                                                 |
| `toJsonEntry`      | `(entry: FancyLogEntry) => Record<string, unknown>` | [`JsonEntry`](#jsonentry) | Turn an entry into the object its JSON line contains, in place of the default. The logger calls it only in the JSON format                                 |

Returns a [`LoggerInstance`](#loggerinstance), with no `spinner`.

| Throws  | When                           |
| :------ | :----------------------------- |
| `Error` | `level` or `format` is unknown |

Each entry goes to the console method of its type, eg. `console.error` for an
`error` entry. `success` entries use `console.info`.

- In text, the logger writes a header styled with CSS, then the variables as an
  object, when they have keys
- In JSON, the logger passes each entry to the console as an object
- The logger passes the values of the variables as they are, so the devtools can
  expand them. It has no limits
- The `redactor` gets a `Map`, a `Set`, an `Error`, a `Date` or a class instance
  as a whole, and never the values inside it

</details>

### `logger.error`, `logger.warn`, `logger.info`, `logger.success`, `logger.debug`

Write one entry of the method's type, eg. `warn` writes a `warn` entry.

```ts
logger.error(message: string, variables?: Record<string, unknown>): void
logger.warn(message: string, variables?: Record<string, unknown>): void
logger.info(message: string, variables?: Record<string, unknown>): void
logger.success(message: string, variables?: Record<string, unknown>): void
logger.debug(message: string, variables?: Record<string, unknown>): void
```

<details>
<summary>Example, inputs, details</summary>

```ts capture=10.log-methods
import { buildLogger } from "@asd14/fancy-logger/node"

const logger = buildLogger({ namespace: "sync", level: "debug" })

logger.error("Sync failed", { reason: "timeout" })
logger.warn("One user is stale", { userId: "usr_12" })
logger.info("Sync started", { batch: 1 })
logger.success("Sync finished", { users: 42 })
logger.debug("Cache miss", { key: "usr_12" })
```

![logger.error, logger.warn, logger.info, logger.success, logger.debug - @asd14/fancy-logger](media/10.log-methods/scene.png)

| Name        | Type                      | Default  | Description                              |
| :---------- | :------------------------ | :------- | :--------------------------------------- |
| `message`   | `string`                  | required | The text of the entry                    |
| `variables` | `Record<string, unknown>` | `{}`     | Names to any values, eg. `{ userId: 7 }` |

`success` writes at every level, the others only at the levels that allow their
type. The entry contains the time since the previous entry of `error`, `warn`,
`info`, `success` or `debug`, `sinceLastEntryMs` in JSON. A call that the level
hides writes no entry, and does not reset that time.

In Node text, an entry is a line with the type label, the namespace, the
message, the variables, then the duration, colored by its grade against
`thresholds`. Each variable shows as `name=value`: a string as it is, an error
as its first line, eg. `TypeError: Bad id`, and any other value as JSON.

Under the line of an `error` entry, the stack block of each error variable
follows. Other entries show an error variable only as its first line.

In Node, the logger turns the variables of an entry into plain data, cut to the
limits, so one entry stays short in a terminal and small in a log platform. The
walk calls 3 functions on each value, the parent before its children:

1. `redactor`, on the value as logged, eg. an Error or a Map
2. `toPlainNode`, which turns the value into plain data, as `toJsonNode` of
   `@asd14/m` does, eg. a Date becomes its ISO string, and an Error its name,
   message, stack, own keys and cause. It differs from `toJsonNode` in 3 cases:
   - A function becomes `"[Function: onDone]"`
   - A symbol becomes `"Symbol(id)"`
   - `NaN`, `Infinity` and `-Infinity` become `undefined`, so neither format
     writes the key
3. `cutNode`, which cuts the value to the limits, before the walk enters an
   array or an object

A value that contains its ancestor becomes the path to it, eg.
`"[Circular: team]"`.

A `Map` with only string keys becomes an object. Any other `Map` becomes
`[key, value]` pairs, so its `path` holds no key name, eg. `["map", 0, 0]` is
the first key. The same `Map` variable can switch between the 2 shapes as its
key types change.

</details>

### `logger.tadaa`

Write a banner, eg. when a long job finishes. In JSON, write one `success`
entry.

```ts
logger.tadaa(input: TadaaInput): void
```

<details>
<summary>Example, inputs, details</summary>

```ts capture=11.tadaa
import { buildLogger } from "@asd14/fancy-logger/node"

const logger = buildLogger({ namespace: "import/users" })

logger.tadaa({
  title: "User import finished",
  message: "Successfully imported 3 users",
  note: "Processed 5/5, row warnings: 1, errors: 1",
})
```

![logger.tadaa - @asd14/fancy-logger](media/11.tadaa/scene.png)

| Name      | Type     | Default  | Description                         |
| :-------- | :------- | :------- | :---------------------------------- |
| `title`   | `string` | required | The title of the banner             |
| `message` | `string` | `""`     | The line under the title            |
| `note`    | `string` | `""`     | The line under the message, in gray |

`tadaa` writes at every level.

The text banners, in Node and the browser, show the title, the message and the
note only. The message and the note pass the `redactor` and the limits, as
variables do. The title skips them, as an entry's message does.

- In Node text, the logger writes the lines between two borders. Each border is
  as wide as the content plus 25 columns, at most the width of the terminal, or
  80 columns when `stderr` is not a terminal. The banner skips an empty
  `message` or `note`
- In browser text, the logger writes one `TADAA! <namespace>: <title>` line and
  an object with `message` and `note`
- In JSON, the logger writes one `success` entry, with `TADAA! <title>` as its
  message, and the message and the note as variables. The entry contains the
  default variables, and no `sinceLastEntryMs`

</details>

### `logger.spinner.start`

Start a task. The spinner tracks a task that processes many items in the Node
logger.

```ts
logger.spinner.start(
  message: string,
  options?: {
    context?: Record<string, unknown>
    total?: number
    stopLabel?: string
  }
): SpinnerTask
```

<details>
<summary>Example, inputs, returns, details</summary>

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

![logger.spinner.start - @asd14/fancy-logger](media/09.progress-long-task/scene.gif)

| Name        | Type                      | Default  | Description                                                                |
| :---------- | :------------------------ | :------- | :------------------------------------------------------------------------- |
| `message`   | `string`                  | required | The message of the task                                                    |
| `context`   | `Record<string, unknown>` | `{}`     | The variables of the task, on each line and on the stop entry              |
| `total`     | `number`                  | none     | The expected item count. The progress shows `[2/3]` with it, `[2]` without |
| `stopLabel` | `string`                  | `"done"` | The text after the message on the stop entry, eg. `Sync users…done`        |

Returns a [`SpinnerTask`](#spinnertask).

The spinner writes at every level.

A task that starts when no task runs becomes the active task, one per process
across all loggers: two animations would repaint the same terminal line. It
animates with `yocto-spinner` when `format` is `text`, `stderr` is a terminal,
`TERM` is not `dumb` and `CI` is not set. `NO_COLOR` turns off color, not the
animation.

A task writes plain entries when another task runs, or when it cannot animate. A
plain task writes one `info` entry at `start` and one stop entry at `stop`.

The first task that starts while another runs emits a process warning, with the
code `FANCY_LOGGER_SPINNER_OVERLAP`. Node writes the warning, not the logger.
The app can catch it with `process.on("warning")` or silence it with
`--no-warnings`.

In text, the spinner writes the context and the progress into the line of a
task, eg. `Sync users file=users.csv [3/3: ✔1 ⚠1 ✘1]`. In JSON, it writes them
as variables, so a log platform can query them:

- The message is plain, eg. `"Sync users…done"`
- `vars` contain the context, `processedCount`, `expectedTotalCount`,
  `successCount`, `warnCount` and `errorCount`
- `vars` of the stop entry also contain `sinceSpinnerStartMs`

</details>

### `task.setCurrent`

Set the context of the current item.

```ts
task.setCurrent(context?: Record<string, unknown>): void
```

<details>
<summary>Inputs, details</summary>

| Name      | Type                      | Default | Description               |
| :-------- | :------------------------ | :------ | :------------------------ |
| `context` | `Record<string, unknown>` | `{}`    | The variables of the item |

The animated line shows the `start` context, then this context. Each call
replaces the previous context. The stop entry does not show it.

A plain task, or a task after `stop`, ignores the call.

</details>

### `task.tick`

Count one item.

```ts
task.tick(outcome?: "success" | "warn" | "error"): void
```

<details>
<summary>Inputs, details</summary>

| Name      | Type                             | Default     | Description        |
| :-------- | :------------------------------- | :---------- | :----------------- |
| `outcome` | `"success" \| "warn" \| "error"` | `"success"` | The item's outcome |

After the first `warn` or `error`, the progress shows the count of each outcome
above 0, eg. `[3/3: ✔1 ⚠1 ✘1]`.

A task after `stop` ignores the call.

</details>

### `task.stop`

Write the stop entry, and return the stats of the task.

```ts
task.stop(options?: {
  label?: string
  context?: Record<string, unknown>
}): SpinnerStopStats
```

<details>
<summary>Inputs, returns, details</summary>

| Name      | Type                      | Default                    | Description                                              |
| :-------- | :------------------------ | :------------------------- | :------------------------------------------------------- |
| `label`   | `string`                  | `stopLabel`, else `"done"` | The text after the message on the stop entry             |
| `context` | `Record<string, unknown>` | `{}`                       | Variables added to the `start` context on the stop entry |

Returns the [`SpinnerStopStats`](#spinnerstopstats).

The type of the stop entry is `error` if any tick was `error`, else `warn` if
any tick was `warn`, else `success`.

The stop entry contains the time since `start`, not the time since the previous
entry. In JSON, `vars.sinceSpinnerStartMs` contains it, in milliseconds.

A second `stop` writes nothing, and returns the same stats.

</details>

## Types

Both import paths export `FancyLogEntry`, `LoggerInstance` and
`LoggerFactoryOptions`. They export none of the other types below.

### `LoggerFactoryOptions`

Options for `buildLogger` in Node runtimes. The limits cut the variables of each
entry, so one entry stays short in a terminal and small in a log platform.

```ts
type LoggerFactoryOptions = LogValueLimits & {
  /** The name before the message of each entry, eg. `"jobs/import"`. */
  namespace: string
  /**
   * The least severe entries to write, eg. `warn` writes `error` and `warn`
   * entries. The logger writes `success` entries, the `tadaa` banner and the
   * spinner at every level.
   *
   * @default LOG_LEVEL, else "info"
   */
  level?: FancyLevel
  /**
   * Write each entry as text for people, or as JSON for log pipelines.
   *
   * @default LOG_FORMAT, else "text"
   */
  format?: FancyFormat
  /**
   * The times, in milliseconds, that grade a duration, and so pick its color.
   *
   * @default { good: 100, meh: 500 }
   */
  thresholds?: DurationThresholds
  /**
   * Variables every entry of the logger contains. A call's variable of the
   * same name wins.
   *
   * @default {}
   */
  defaultVariables?: LogVariables
  /** Hide secrets in the variables of each entry, before the logger writes them. */
  redactor?: Redactor
  /**
   * Turn an entry into the object its JSON line contains, in place of the
   * default: `@timestamp`, `level`, `message`, `namespace`, `type` and `vars`.
   * The logger calls it only in the JSON format.
   */
  toJsonEntry?: (entry: FancyLogEntry) => Record<string, unknown>
}
```

`FancyLevel` is `"error" | "warn" | "info" | "debug"`, `FancyFormat` is
`"text" | "json"`, and `LogVariables` is `Record<string, unknown>`.

In the browser, `LoggerFactoryOptions` has no `LogValueLimits`, and `level` and
`format` default to `"info"` and `"text"`.

### `LogValueLimits`

The limits of the Node logger.

```ts
type LogValueLimits = {
  /**
   * How many levels of arrays and objects to keep in the variables of an
   * entry. A deeper one becomes a marker, eg. `"[Object: 3 keys]"`
   *
   * @default 5
   */
  maxDepth?: number
  /**
   * The most items of an array, and keys of an object, to keep. The rest
   * become one marker, eg. `"… 20 more items"`
   *
   * @default 100
   */
  maxItems?: number
  /**
   * The most characters of a string to keep. A marker counts the rest, eg.
   * `"… [40 more characters]"`. When a line break falls within the limit, the
   * string ends after the last one, so it keeps each line whole, eg. a stack
   * frame
   *
   * @default 250
   */
  maxStringLength?: number
  /**
   * The most keys and items to keep in the variables of an entry, over every
   * level. An array or an object past it keeps what fits, then a marker, eg.
   * `"… 20 more items"`. It becomes a marker when nothing fits, eg.
   * `"[Object: 3 keys]"`
   *
   * @default 1000
   */
  maxValues?: number
}
```

A marker is singular for 1, eg. `"… 1 more item"`. An object past `maxItems` or
`maxValues` ends with a `"…"` key, eg. `"…": "3 more keys"`.

### `Redactor`

Hide secrets in the variables of an entry. The logger calls it on each value,
the parent before its children, with the path to the value, eg.
`["user", "password"]`. Return the value to write, or `undefined` to leave the
key out of the entry. The browser console still shows the key, as `undefined`.

```ts
type Redactor = (value: unknown, path: WalkPath) => unknown
```

At the root, `path` is `[]` and `value` is the whole variables object. Return an
object there.

In Node, a `Map` with only string keys becomes an object. Any other `Map`
becomes `[key, value]` pairs, so its `path` holds no key name, eg.
`["map", 0, 0]` is the first key. The same `Map` variable can switch between the
2 shapes as its key types change.

In the browser, the logger keeps the values as they are. The redactor gets a
`Map`, a `Set`, an `Error`, a `Date` or a class instance as a whole, and never
the values inside it.

```ts
const hidePassword: Redactor = (value, path) =>
  path.at(-1) === "password" ? "[REDACTED]" : value
```

`WalkPath` is `readonly (string | number)[]`, from `@asd14/m/any-value`. Both
import paths export `Redactor` as a type:

```ts
import type { Redactor } from "@asd14/fancy-logger/node"
```

### `DurationThresholds`

Thresholds in milliseconds that grade a duration.

```ts
type DurationThresholds = {
  /** The logger colors a duration below this threshold green. */
  good: number
  /**
   * The logger colors a duration below this threshold yellow. It colors a
   * longer duration red.
   */
  meh: number
}
```

### `LoggerInstance`

The logger that `buildLogger` returns in Node.

```ts
type LoggerInstance = LogMethods & {
  /**
   * Write a banner, eg. when a long job finishes. In JSON, write one `success`
   * entry.
   */
  tadaa: (input: TadaaInput) => void
  spinner: SpinnerInstance
}

type LogMethods = {
  error: LogMethod
  warn: LogMethod
  info: LogMethod
  success: LogMethod
  debug: LogMethod
}

type LogMethod = (message: string, variables?: Record<string, unknown>) => void

/** Track a task that processes many items in the Node logger. */
type SpinnerInstance = {
  /** Start a task. */
  start: (message: string, options?: SpinnerStartOptions) => SpinnerTask
}
```

For `SpinnerStartOptions`, see [`logger.spinner.start`](#loggerspinnerstart).

In the browser, `LoggerInstance` has no `spinner`.

### `FancyLogEntry`

One entry, before the logger turns it into text or JSON.

```ts
type FancyLogEntry = {
  /** The type of the entry. */
  type: "error" | "warn" | "info" | "success" | "debug"
  /** The name before the message of each entry. */
  namespace: string
  message: string
  /** The variables, after the redactor and, in Node, the limits. */
  variables: LogVariables
  /** The time since the previous entry of the log methods, in milliseconds. */
  sinceLastEntryMs?: number
  /** The time since a spinner task started, on its stop entry, in milliseconds. */
  sinceSpinnerStartMs?: number
}
```

`toJsonEntry` gets it, see the
[Write JSON for a log pipeline](../README.md#write-json-for-a-log-pipeline)
example:

![Write JSON for a log pipeline, in a custom shape - @asd14/fancy-logger](media/05.write-json_custom-shape/scene.png)

### `JsonEntry`

The JSON shape of an entry, the same in Node and the browser. Log platforms read
these fields with no parser config:

- `@timestamp`: Datadog, LogScale and Splunk read it as the event time
- `level`: Datadog, Loki and AWS Lambda read it as the severity
- `namespace`: the `namespace` of the logger, a plain field
- `type`: `success`, only on a `success` entry, a plain field
- `vars`: Datadog, LogScale, Splunk, Loki and AWS Lambda read it as the
  variables

```ts
type JsonEntry = {
  "@timestamp": string
  "level": "error" | "warn" | "info" | "debug"
  "message": string
  "namespace": string
  "type"?: "success"
  "vars": Record<string, unknown>
  "sinceLastEntryMs"?: number
}
```

Log platforms read only `error`, `warn`, `info` and `debug` as a severity. For a
`success` entry, the logger sets `level` to `info` and `type` to `success`.

Times stay numbers in milliseconds, rounded to 2 decimals, so a log pipeline can
compute with them. On a spinner stop entry, the logger adds
`sinceSpinnerStartMs` to `vars`, next to the other variables.

![Write JSON for a log pipeline - @asd14/fancy-logger](media/04.write-json_text-and-json/scene.png)

### `TadaaInput`

The input of `tadaa`.

```ts
type TadaaInput = {
  /** The title of the banner. */
  title: string
  /**
   * The line under the title.
   *
   * @default ""
   */
  message?: string
  /**
   * The line under the message, in gray.
   *
   * @default ""
   */
  note?: string
}
```

### `SpinnerTask`

The task that `spinner.start` returns.

```ts
type SpinnerTask = {
  /**
   * Set the context of the current item. The animated line shows the `start`
   * context, then this one. Each call replaces the previous context. The stop
   * entry does not show it. A plain task, or a task after `stop`, ignores the
   * call.
   */
  setCurrent: (context?: SpinnerContext) => void
  /** Count one item. */
  tick: (outcome?: SpinnerOutcome) => void
  /** Write the stop entry, and return the stats of the task. */
  stop: (options?: SpinnerStopOptions) => SpinnerStopStats
}
```

`SpinnerContext` is `Record<string, unknown>`, and `SpinnerOutcome` is
`"success" | "warn" | "error"`. For `SpinnerStopOptions`, see
[`task.stop`](#taskstop).

### `SpinnerStopStats`

The stats that `task.stop` returns.

```ts
type SpinnerStopStats = {
  /** The tick count. */
  processedCount: number
  /** The `total` of `start`. */
  expectedTotalCount?: number
  /** The count of `success` ticks. */
  successCount: number
  /** The count of `warn` ticks. */
  warnCount: number
  /** The count of `error` ticks. */
  errorCount: number
  /** Time from `start` to `stop`, rounded to 2 decimals. */
  elapsedMs: number
}
```

## Environment variables

The Node logger reads them on each `buildLogger` call, so a value set after the
import counts, eg. by a `.env` loader. The browser logger reads none of them.

| Name         | Values                                            | Default | Description                                                                 |
| :----------- | :------------------------------------------------ | :------ | :-------------------------------------------------------------------------- |
| `LOG_LEVEL`  | `error`, `warn`, `info`, `debug`, or another form | `info`  | The default `level`                                                         |
| `LOG_FORMAT` | `text`, `json`, in any case                       | `text`  | The default `format`                                                        |
| `NO_COLOR`   | any value                                         | unset   | Non-empty turns off color. The spinner animation stays on                   |
| `CI`         | any value                                         | unset   | Non-empty turns off color. Set, even empty, turns off the spinner animation |
| `NODE_ENV`   | any value                                         | unset   | A value that contains `production` turns off color                          |
| `TERM`       | any value                                         | -       | `dumb` turns off the spinner animation                                      |

An unset or empty `LOG_LEVEL` or `LOG_FORMAT` gives the default. With an unknown
value, `buildLogger` throws.

### `LOG_LEVEL`

`LOG_LEVEL` takes a level name or its other form, in any case:

| Value                    | Level   |
| :----------------------- | :------ |
| `error`, `err`           | `error` |
| `warn`, `warning`, `wrn` | `warn`  |
| `info`, `inf`            | `info`  |
| `debug`, `dbg`           | `debug` |

```sh
LOG_LEVEL=WRN node app.js
```
