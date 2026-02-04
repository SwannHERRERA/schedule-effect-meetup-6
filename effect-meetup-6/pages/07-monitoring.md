---
hide: true

# Collection & Monitoring

Track schedule execution:

````md magic-move {lines: true}
```ts
// Collect all inputs
const inputLog = Schedule.collectAllInputs<string>()
// Output: Chunk["a", "b", "c", ...]
```

```ts
// Collect all outputs
const outputLog = Schedule.fixed("1s").pipe(
  Schedule.collectAllOutputs
)
// Output: Chunk[0, 1, 2, 3, ...]
```

```ts
// Collect while condition holds
const whilePending = Schedule.collectWhile<string>((s) => s === "pending")
```

```ts
// Collect until condition met
const untilSuccess = Schedule.collectUntil<string>((s) => s === "success")
```

```ts
// Count repetitions
const withCount = Schedule.exponential("100 millis").pipe(
  Schedule.repetitions
)
// Output: 0, 1, 2, 3, ... (regardless of original output)
```

```ts
// Get delays instead of outputs
const delays = Schedule.exponential("100 millis").pipe(
  Schedule.delays
)
// Output: 100ms, 200ms, 400ms, ...
```
````

---

# Effect-Smol: Collection Changes

## Renamed Methods

| Original | Effect-Smol |
|----------|-------------|
| `collectAllInputs()` | `collectInputs(self)` |
| `collectAllOutputs()` | `collectOutputs(self)` |

## Unified Methods

| Original | Effect-Smol |
|----------|-------------|
| `collectWhile(f)` + `collectWhileEffect(f)` | `collectWhile(self, f)` (receives Metadata) |

## Removed Methods

- `collectUntil`, `collectUntilEffect` → Use `collectWhile` with negated predicate

---

# Effect-Smol: Reduction Changes

## Changes

| Original | Effect-Smol |
|----------|-------------|
| `reduce(zero, f)` | `reduce(self, initial, combine)` (initial is lazy) |
| `reduceEffect(zero, f)` | Integrated into `reduce` |

---
hide: true
---

# State Management

Control schedule state:

````md magic-move {lines: true}
```ts
// Reset after period of inactivity
const resettable = Schedule.exponential("100 millis").pipe(
  Schedule.resetAfter("5 seconds")
)
// If no input for 5s, backoff restarts at 100ms
```

```ts
// Reset based on output value
const resetOnError = Schedule.exponential("100 millis").pipe(
  Schedule.resetWhen((delay) => delay > "10 seconds")
)
```

```ts
// Fold over outputs
const sum = Schedule.fixed("1s").pipe(
  Schedule.reduce(0, (acc, count) => acc + count)
)
// Output: 0, 1, 3, 6, 10, ...
```

```ts
// Effectful folding
const effectfulSum = Schedule.fixed("1s").pipe(
  Schedule.reduceEffect(0, (acc, count) =>
    Effect.succeed(acc + count)
  )
)
```
````

---
hide: true
---

# Conditional Execution

Add stopping conditions:

````md magic-move {lines: true}
```ts
// Stop based on input
const stopOnError = Schedule.fixed("1s").pipe(
  Schedule.untilInput((input: string) => input.startsWith("error"))
)
```

```ts
// Stop based on output
const stopAfterTen = Schedule.forever.pipe(
  Schedule.untilOutput((count) => count >= 10)
)
```

```ts
// Continue while condition holds
const whilePositive = Schedule.identity<number>().pipe(
  Schedule.whileInput((n) => n > 0)
)
```

```ts
// Continue while output condition
const whileSmall = Schedule.exponential("100 millis").pipe(
  Schedule.whileOutput((delay) => delay < "5 seconds")
)
```

```ts
// Effectful conditions
const untilHealthy = Schedule.fixed("1 second").pipe(
  Schedule.untilOutputEffect((_) => checkHealth())
)
```
````

---
hide: true
---

# Tapping & Side Effects

Observe schedule execution:

````md magic-move {lines: true}
```ts
// Tap into inputs
const logInputs = Schedule.identity<string>().pipe(
  Schedule.tapInput((input) =>
    Effect.log(`Received: ${input}`)
  )
)
```

```ts
// Tap into outputs
const logOutputs = Schedule.fixed("1s").pipe(
  Schedule.tapOutput((count) =>
    Effect.log(`Iteration ${count} complete`)
  )
)
```

```ts
// React to decisions
const onDecision = Schedule.exponential("100 millis").pipe(
  Schedule.onDecision((delay, decision) =>
    Effect.gen(function* () {
      yield* Effect.log(`Delay: ${delay}`)
      if (ScheduleDecision.isDone(decision)) {
        yield* Effect.log("Schedule complete")
      }
    })
  )
)
```

```ts
// Add finalizer
const withCleanup = Schedule.recurs(5).pipe(
  Schedule.ensuring(Effect.log("Schedule finished"))
)
```
````

---

# Effect-Smol: State Management Changes

## Removed Methods

- `resetWhen(f)` → Not available
- `resetAfter(duration)` → Not available
- `upTo(duration)` → Use `during` or `while`

---

# Effect-Smol: Side Effects Changes

## Available Methods (Both)

- `tapInput(f)` - Run effect on each input
- `tapOutput(f)` - Run effect on each output

## Removed Methods

- `onDecision(f)` → Not available
- `ensuring(finalizer)` → Not available

---

# Effect-Smol: Monitoring Changes

## Available Methods

- `delays` - Output delays (same in both)

## Removed Methods

- `repetitions` → Access via `Metadata.attempt`

---

# Effect-Smol: Execution Changes

## Removed Methods

- `run(now, inputs)` → Use `Effect.repeat` or `Effect.retry`
- `driver` → Use `toStep`, `toStepWithMetadata`, `toStepWithSleep`

## New Methods (Effect-Smol)

| Method | Description |
|--------|-------------|
| `toStep(schedule)` | Extract step function |
| `toStepWithMetadata(schedule)` | Extract step with metadata |
| `toStepWithSleep(schedule)` | Extract step with auto-sleep |

---

# Summary: Schedule Combinators

| Category | Key Methods |
|----------|-------------|
| **Constructors** | `once`, `forever`, `recurs`, `exponential`, `cron`, `fixed`, `spaced` |
| **Sequential** | `andThen`, `andThenEither`, `compose` |
| **Parallel** | `union`, `intersect`, `zipWith`, `bothInOut` |
| **Output** | `map`, `mapEffect`, `as`, `passthrough` |
| **Input** | `mapInput`, `mapInputEffect`, `check` |
| **Delay** | `addDelay`, `delayed`, `jittered`, `modifyDelay` |
| **Conditions** | `recurs`, `recurUpTo`, `untilInput`, `whileOutput` |
| **Collection** | `collectAllOutputs`, `reduce`, `repetitions` |

---

<style>
@import url('https://fonts.googleapis.com/css2?family=Fira+Code:wght@400;500;600&display=swap');

.slidev-code, code, pre {
  font-family: 'Fira Code', monospace !important;
  font-feature-settings: "liga" 1, "calt" 1;
  font-variant-ligatures: common-ligatures;
}
</style>
