---

# Schedule Transformation Methods

Modify schedules without changing their core behavior:

- **Output mapping** - Transform what the schedule produces
- **Input mapping** - Adapt the schedule to different inputs
- **Delay modifications** - Adjust timing dynamically
- **Jitter/randomization** - Add randomness to delays

---

# Output Mapping

Transform what the schedule produces:

````md magic-move {lines: true}
```ts
// Map outputs to a different type
const withDelayInfo = Schedule.exponential("100 millis").pipe(
  Schedule.map((delay) => ({ 
    delay, 
    timestamp: Date.now() 
  }))
)
```

```ts
// Effectful output transformation
const withLogging = Schedule.fixed("1 second").pipe(
  Schedule.mapEffect((count) => 
    Effect.gen(function* () {
      yield* Effect.log(`Iteration ${count}`)
      return count
    })
  )
)
```

```ts
// Map both input and output
const transformed = Schedule.identity<number>().pipe(
  Schedule.mapBoth({
    onInput: (str: string) => parseInt(str),
    onOutput: (n) => n * 2
  })
)
```

```ts
// Replace output with constant
const alwaysUnit = Schedule.forever.pipe(Schedule.as(void 0))
```

```ts
// Pass through input instead of schedule output
const passthrough = Schedule.fixed("1s").pipe(Schedule.passthrough)
```
````

---

# Input Mapping

Adapt schedules to different input types:

````md magic-move {lines: true}
```ts
// Transform input before schedule receives it
const adapted = Schedule.recurWhile<number>((n) => n < 10).pipe(
  Schedule.mapInput((str: string) => str.length)
)
// Schedule sees numbers, caller provides strings
```

```ts
// Effectful input transformation
const asyncInput = Schedule.identity<string>().pipe(
  Schedule.mapInputEffect((id: number) =>
    fetchUser(id).pipe(Effect.map(user => user.name))
  )
)
```

```ts
// Transform required context
const withMappedContext = Schedule.identity<string>().pipe(
  Schedule.mapInputContext((ctx) =>
    ctx.pipe(Context.add(LoggerLive))
  )
)
```
````

---

# Delay Modifications

Adjust timing dynamically:

````md magic-move {lines: true}
```ts
// Add computed delay to every interval
const withExtraDelay = Schedule.fixed("1 second").pipe(
  Schedule.addDelay((count: number) => Duration.millis(count * 100))
)
// 1s, 1.1s, 1.2s, 1.3s, ...
```

```ts
// Effectful delay computation
const getSystemLoad = Effect.succeed(0.5)
const adaptiveDelay = Schedule.fixed("1 second").pipe(
  Schedule.addDelayEffect((count: number) =>
    getSystemLoad.pipe(
      Effect.map(load => load > 0.8 ? "2 seconds" : "0 millis")
    )
  )
)
```

```ts
// Modify existing delays
const modified = Schedule.exponential("100 millis").pipe(
  Schedule.delayed((duration) => Duration.times(duration, 1.5))
)
// 150ms, 300ms, 600ms, ...
```

```ts
// Custom delay modification with output context
const contextAware = Schedule.exponential("100 millis").pipe(
  Schedule.modifyDelay((delay: Duration.Duration, _computedDelay) =>
    Duration.lessThan(delay, Duration.seconds(1)) 
      ? delay 
      : Duration.times(delay, 2)
  )
)
```

```ts
// Use schedule's own output as delay
const selfDelayed = Schedule.unfold(100, n => n * 2).pipe(
  Schedule.map((n) => Duration.millis(n)),
  Schedule.delayedSchedule
)
```
````

---
hide: true

# Jitter & Randomization

Add randomness to prevent synchronization:

````md magic-move {lines: true}
```ts
// Default jitter: 80% - 120% of interval
const jittered = Schedule.fixed("1 second").pipe(
  Schedule.jittered
)
// Actual delays: 800ms - 1200ms
```

```ts
// Custom jitter range
const conservative = Schedule.fixed("1 second").pipe(
  Schedule.jitteredWith({ min: 0.9, max: 1.1 })
)
// 900ms - 1100ms
```

```ts
// Aggressive jitter for distributed systems
const aggressive = Schedule.exponential("100 millis").pipe(
  Schedule.jitteredWith({ min: 0.5, max: 1.5 })
)
// Prevents thundering herd on recovery
```

```ts
// Combined with other transformations
const robust = Schedule.exponential("100 millis").pipe(
  Schedule.jittered,
  Schedule.compose(Schedule.recurs(10)),
  Schedule.map((delay) => ({ delay, jittered: true }))
)
```
````

---

# Effect-Smol: Transformation Changes

## Unified Methods (Effect-Smol)

| Original | Effect-Smol |
|----------|-------------|
| `map(f)` + `mapEffect(f)` | `map(f)` (accepts both) |
| `addDelay(f)` + `addDelayEffect(f)` | `addDelay(f)` (accepts both) |
| `modifyDelay(f)` + `modifyDelayEffect(f)` | `modifyDelay(f)` (accepts both) |

## Removed Methods

- `as(value)` → Use `map(() => value)`
- `asVoid` → Use `map(() => undefined)`
- `mapInput`, `mapInputEffect`, `mapInputContext` → Not available
- `mapBoth`, `mapBothEffect` → Not available
- `delayed`, `delayedEffect` → Use `modifyDelay`
- `delayedSchedule` → Not available
- `jittered`, `jitteredWith` → Use `modifyDelay` with random

---

# Effect-Smol: Control Flow Changes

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

The predicate receives full `Metadata<Output, Input>`:
- `input` - Current input value
- `output` - Current output value
- `duration` - Scheduled delay
- `attempt` - Recurrence count (1-based)
- `start` - Start timestamp
- `now` - Current timestamp
- `elapsed` - Total elapsed time
- `elapsedSincePrevious` - Time since last execution
