# Effect Schedule vs Effect-Smol

## Comparison Guide

Effect Meetup Paris #6

03.02.2026

<div class="abs-br m-6 text-sm opacity-50">
  Swann Herrera
</div>

---

# Overview

- **Effect-Smol** (v4.0+) introduces significant API simplifications
- **Smaller API surface**: 70+ methods → 30+ methods
- **Explicit error handling**: New `Error` type parameter
- **Unified metadata system**: Single `Metadata` object
- **Unified effects**: No separate pure/effectful variants

---

# Core Model Changes

## Type Signature

| Aspect | Original Effect | Effect-Smol |
|--------|----------------|-------------|
| **Type** | `Schedule<Out, In, R>` | `Schedule<Output, Input, Error, Env>` |
| **Output** | `Out` | `Output` |
| **Input** | `In` | `Input` |
| **Requirements** | `R` (environment) | `Env` (environment) |
| **Error** | N/A (in step effect) | `Error` (explicit in type) |

<v-click>

**Key Change:** Effect-smol adds explicit `Error` type parameter to the Schedule itself, making error handling more transparent.

</v-click>

---

# Core Interface Changes

````md magic-move {lines: true}
```ts
// Original Effect
interface Schedule<Out, In, R> {
  readonly initial: any
  step(
    now: number,
    input: In,
    state: any
  ): Effect<readonly [any, Out, ScheduleDecision], never, R>
}
```

```ts
// Effect-Smol
interface Schedule<Output, Input, Error, Env> {
  // Step function returns a Pull
  step: Effect<
    (now: number, input: Input) => Pull<[Output, Duration], Error, Output, Env>,
    Error,
    Env
  >
}

// Creating a schedule from a step function
const fromStep = <Input, Output, Error, Env>(
  step: Effect<
    (now: number, input: Input) => Pull<[Output, Duration], Error, Output, Env>,
    Error,
    Env
  >
): Schedule<Output, Input, Error, Env>
```

```ts
// Effect-Smol Metadata System
interface Metadata<Output, Input> {
  readonly input: Input
  readonly output: Output
  readonly duration: Duration
  readonly attempt: number
  readonly start: number
  readonly now: number
  readonly elapsed: number
  readonly elapsedSincePrevious: number
}

// Creating with metadata-aware step
const fromStepWithMetadata = <Input, Output, Error, Env>(
  step: Effect<
    (options: Metadata<Input>) => Pull<[Output, Duration], Error, Output, Env>,
    Error,
    Env
  >
): Schedule<Output, Input, Error, Env>
```
````

---

# Constructor Changes

## Removed Constructors

- `stop` → Use `recurs(0)`
- `count` → Use `forever`
- `succeed<A>(value)` → Use `unfold` with constant
- `sync<A>(f)` → Use `unfold`
- `fromDelay`, `fromDelays` → Use `spaced` + `take`
- `linear` → Use `unfold`
- `secondOfMinute`, `minuteOfHour`, `hourOfDay`, `dayOfMonth`, `dayOfWeek` → Use `cron`

---

# Constructor Changes

## Renamed Constructors

| Original | Effect-Smol |
|----------|-------------|
| `recurUpTo(duration)` | `during(duration)` |

## New Constructors

| Method | Description |
|--------|-------------|
| `fromStep(step)` | Create schedule from step effect |
| `fromStepWithMetadata(step)` | Create with metadata-aware step |
| `take(n)` | Limit to n executions |
| `during(duration)` | Time-bounded execution |

---

# Combination Methods

## Renamed Methods

| Original | Effect-Smol |
|----------|-------------|
| `union` | `either` |
| `intersect` | `both` |
| `zipLeft` | `bothLeft` |
| `zipRight` | `bothRight` |
| `zipWith` | `bothWith` |
| `andThenEither` | `andThenResult` |
| `unionWith` | `eitherWith` |

---

# Combination Methods

## Removed Methods

- `intersectWith` → Use `bothWith`
- `bothInOut` → Use `both` with `map`

---

# Transformation Methods

## Unified Methods (Effect-Smol)

| Original | Effect-Smol |
|----------|-------------|
| `map(f)` + `mapEffect(f)` | `map(f)` (accepts both) |
| `addDelay(f)` + `addDelayEffect(f)` | `addDelay(f)` (accepts both) |
| `modifyDelay(f)` + `modifyDelayEffect(f)` | `modifyDelay(f)` (accepts both) |

---

# Transformation Methods

## Removed Methods

- `as(value)` → Use `map(() => value)`
- `asVoid` → Use `map(() => undefined)`
- `mapInput`, `mapInputEffect`, `mapInputContext` → Not available
- `mapBoth`, `mapBothEffect` → Not available
- `delayed`, `delayedEffect` → Use `modifyDelay`
- `delayedSchedule` → Not available
- `jittered`, `jitteredWith` → Use `modifyDelay` with random

---

# Control Flow Methods

## Unified Predicate Method

**Original Effect:**
```ts
recurUntil(f)
recurUntilEffect(f)
recurWhile(f)
recurWhileEffect(f)
untilInput(f)
untilInputEffect(f)
untilOutput(f)
untilOutputEffect(f)
whileInput(f)
whileInputEffect(f)
whileOutput(f)
whileOutputEffect(f)
check(f)
checkEffect(f)
```

**Effect-Smol:**
```ts
while(f)  // Single unified predicate method
```

---

# Control Flow Methods

## Effect-Smol `while` Method

```ts
while(f: (metadata: Metadata<Output, Input>) => boolean | Effect<boolean>)
```

The predicate receives full `Metadata<Output, Input>`:
- `input` - Current input value
- `output` - Current output value
- `duration` - Scheduled delay
- `attempt` - Recurrence count (1-based)
- `start` - Start timestamp
- `now` - Current timestamp
- `elapsed` - Total elapsed time
- `elapsedSincePrevious` - Time since last execution

---

# Collection Methods

## Renamed Methods

| Original | Effect-Smol |
|----------|-------------|
| `collectAllInputs()` | `collectInputs(self)` |
| `collectAllOutputs()` | `collectOutputs(self)` |

## Unified Methods

| Original | Effect-Smol |
|----------|-------------|
| `collectWhile(f)` + `collectWhileEffect(f)` | `collectWhile(self, f)` (receives Metadata) |

---

# Collection Methods

## Removed Methods

- `collectUntil`, `collectUntilEffect` → Use `collectWhile` with negated predicate

---

# Reduction Methods

## Changes

| Original | Effect-Smol |
|----------|-------------|
| `reduce(zero, f)` | `reduce(self, initial, combine)` (initial is lazy) |
| `reduceEffect(zero, f)` | Integrated into `reduce` |

---

# State Management

## Removed Methods

- `resetWhen(f)` → Not available
- `resetAfter(duration)` → Not available
- `upTo(duration)` → Use `during` or `while`

---

# Side Effects

## Available Methods (Both)

- `tapInput(f)` - Run effect on each input
- `tapOutput(f)` - Run effect on each output

## Removed Methods

- `onDecision(f)` → Not available
- `ensuring(finalizer)` → Not available

---

# Monitoring Methods

## Available Methods

- `delays` - Output delays (same in both)

## Removed Methods

- `repetitions` → Access via `Metadata.attempt`

---

# Execution Methods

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

# Context/Dependency Methods

## Removed Methods

- `provideContext(ctx)` → Use Effect's context provision
- `provideService(tag, service)` → Use Effect's context provision

## New Methods (Effect-Smol)

| Method | Description |
|--------|-------------|
| `satisfiesInputType<T>()` | Type-level constraint |
| `satisfiesOutputType<T>()` | Type-level constraint |
| `satisfiesErrorType<T>()` | Type-level constraint |
| `satisfiesServicesType<T>()` | Type-level constraint |

---
hide: true
---

# Migration Example 1

## Basic Retry with Limit

**Original Effect:**
```ts
const schedule = Schedule.exponential("100 millis").pipe(
  Schedule.intersect(Schedule.recurs(5))
)
```

**Effect-Smol:**
```ts
const schedule = Schedule.exponential("100 millis").pipe(
  Schedule.both(Schedule.recurs(5))
)
```

---
hide: true
---

# Migration Example 2

## Predicate-Based Control

**Original Effect:**
```ts
const schedule = Schedule.forever.pipe(
  Schedule.recurWhile((error) => error.code === "NETWORK_ERROR")
)
```

**Effect-Smol:**
```ts
const schedule = Schedule.forever.pipe(
  Schedule.while((metadata) => metadata.input.code === "NETWORK_ERROR")
)
```

---
hide: true
---

# Migration Example 3

## Collecting Outputs

**Original Effect:**
```ts
const schedule = Schedule.exponential("100 millis").pipe(
  Schedule.collectAllOutputs,
  Schedule.upTo("1 minute")
)
```

**Effect-Smol:**
```ts
const schedule = Schedule.exponential("100 millis").pipe(
  Schedule.collectWhile((metadata) => metadata.elapsed < 60000)
)
```

---
hide: true
---

# Migration Example 4

## Output Mapping

**Original Effect:**
```ts
const schedule = Schedule.recurs(5).pipe(
  Schedule.map((count) => `Attempt ${count}`),
  Schedule.tapOutput((msg) => Console.log(msg))
)
```

**Effect-Smol:**
```ts
const schedule = Schedule.recurs(5).pipe(
  Schedule.map((count) => `Attempt ${count}`),
  Schedule.tapOutput((msg) => Console.log(msg))
)
// Same! (map now accepts effectful functions too)
```

---

# Summary: Philosophy Changes & Renamed Methods

## Philosophy Changes

| Aspect | Original Effect | Effect-Smol |
|--------|----------------|-------------|
| **API Surface** | Large (70+ methods) | Smaller (30+ methods) |
| **Granularity** | Many specialized methods | Fewer, more composable methods |
| **Metadata** | Scattered across methods | Unified `Metadata` object |
| **Effects** | Separate pure/effectful variants | Unified (accepts both) |
| **Error Handling** | Hidden in step effect | Explicit in type signature |
| **Naming** | `union`/`intersect` | `either`/`both` |
| **State** | Explicit initial + step | Encapsulated in closures |

## Renamed Methods

| Original | Effect-Smol |
|----------|-------------|
| `union` | `either` |
| `intersect` | `both` |
| `zipLeft` | `bothLeft` |
| `zipRight` | `bothRight` |
| `zipWith` | `bothWith` |
| `andThenEither` | `andThenResult` |
| `recurUpTo` | `during` |
| `collectAllInputs` | `collectInputs` |
| `collectAllOutputs` | `collectOutputs` |

## Removed Methods

- `stop`, `count`, `succeed`, `sync`, `fromDelay`, `fromDelays`
- `linear`, `secondOfMinute`, `minuteOfHour`, `hourOfDay`, `dayOfMonth`, `dayOfWeek`
- `fromFunction`, `makeWithState`, `as`, `asVoid`, `mapEffect`
- `mapInput`, `mapInputEffect`, `mapInputContext`, `mapBoth`, `mapBothEffect`
- `delayed`, `delayedEffect`, `addDelayEffect`, `modifyDelayEffect`, `delayedSchedule`
- `jittered`, `jitteredWith`, `recurUntil`, `recurWhile`, `untilInput`, `untilOutput`
- `whileInput`, `whileOutput`, `check`, `upTo`, `resetAfter`, `resetWhen`
- `onDecision`, `ensuring`, `repetitions`, `collectUntil`, `collectWhileEffect`
- `reduceEffect`, `provideContext`, `provideService`, `run`, `driver`

---

# Questions?

## Effect Schedule vs Effect-Smol Schedule

<div class="mt-12 text-center">

**Effect-Smol** = Smaller API + Unified Metadata + Explicit Errors

</div>

<style>
@import url('https://fonts.googleapis.com/css2?family=Fira+Code:wght@400;500;600&display=swap');

.slidev-code, code, pre {
  font-family: 'Fira Code', monospace !important;
  font-feature-settings: "liga" 1, "calt" 1;
  font-variant-ligatures: common-ligatures;
}
</style>
