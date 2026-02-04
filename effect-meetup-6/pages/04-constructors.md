---

# Schedule Constructor Methods

Effect Schedule provides a rich set of constructors for creating schedules organized by type:


- **Basic schedules** - Simple recurrence patterns
- **Delay-based** - Time-interval schedules
- **Backoff strategies** - Exponential, linear, fibonacci
- **Recurrence limits** - Control when schedules stop
- **Cron schedules** - Calendar-based timing
- **Custom/state-based** - Build your own logic


---
hide: true
---

# Basic Schedules

Simple, fundamental recurrence patterns:

````md magic-move {lines: true}
```ts
// Run once and stop
const once = Schedule.once
```

```ts
// Run forever, counting recurrences
const forever = Schedule.forever
// Output: 0, 1, 2, 3, ...
```

```ts
// Run exactly N times
const threeTimes = Schedule.recurs(3)
// Output: 0, 1, 2 (then stops)
```

```ts
// Count recurrences with custom output
const count = Schedule.count
// Output: 0, 1, 2, 3, ...
```

```ts
// Always return a constant value
const alwaysTrue = Schedule.succeed(true)
```

```ts
// Return void (for timing only)
const timingOnly = Schedule.asVoid(Schedule.spaced("1 second"))
```
````

---

# Delay-Based Schedules

Control timing with different delay strategies:

````md magic-move {lines: true}
```ts
// Fixed interval from start time
// |-----interval-----|-----interval-----|
const fixed = Schedule.fixed("5 seconds")
```

```ts
// Spaced from end of last execution
// action--delay--action--delay--
const spaced = Schedule.spaced("1 second")
```

```ts
// Single delay, run once
const fromDelay = Schedule.fromDelay("100 millis")
```

```ts
// Multiple sequential delays
const customDelays = Schedule.fromDelays(
  "100 millis",    // 1st: 100ms
  "200 millis",    // 2nd: 200ms
  "500 millis"     // 3rd: 500ms
)
```

```ts
// Windowed execution (aligned to time windows)
// |----window----|----window----|
const windowed = Schedule.windowed("10 seconds")
```
````

---

# Backoff Strategies

Progressive delays for retry scenarios:

---

# Exponential Backoff

```ts
// Exponential backoff: base * factor^n
// 100ms, 200ms, 400ms, 800ms, ...
const exponential = Schedule.exponential("100 millis")
```

<img src="/images/exponential.png" class="w-3/7 mx-auto mt-6" />

---

# Linear Backoff

```ts
// Linear backoff: base * n
// 100ms, 200ms, 300ms, 400ms, ...
const linear = Schedule.linear("100 millis")
```

<img src="/images/linear.png" class="w-3/7 mx-auto mt-6" />

---

# Fibonacci Backoff

```ts
// Fibonacci backoff
// 100ms, 100ms, 200ms, 300ms, 500ms, 800ms, ...
const fibonacci = Schedule.fibonacci("100 millis")
```

<img src="/images/fibonacci.png" class="w-3/7 mx-auto mt-6" />

---
hide: true

# Jitter

```ts
// Add jitter to prevent thundering herd
const withJitter = Schedule.exponential("100 millis").pipe(
  Schedule.jittered  // 80%-120% of delay
)
```

---

# Recurrence Limits

Control when schedules should stop:

````md magic-move {lines: true}
```ts
// Stop after N recurrences
const limited = Schedule.forever.pipe(
  Schedule.compose(Schedule.recurs(5))
)
// Stop after duration elapsed
const timeBoxed = Schedule.spaced("1 second").pipe(
  Schedule.compose(Schedule.recurUpTo("30 seconds"))
)
```

```ts
// Stop while condition is true
const whileSuccess = Schedule.recurWhile((result: string) => result === "pending")
// Stop until condition is true
const untilError = Schedule.recurUntil((result: string) => result.startsWith("error:"))
// Effectful conditions
const checkApiStatus = Effect.succeed({ ready: true })
const untilApiReady = Schedule.recurUntilEffect(() => 
  checkApiStatus.pipe(Effect.map(status => status.ready))
)
```
````

---
hide: true
---

# Cron Schedules

Calendar-based scheduling:

````md magic-move {lines: true}
```ts
// Full cron expression
const dailyReport = Schedule.cron("0 9 * * *")
// Runs at 9:00 AM every day
```

```ts
// With timezone
const nyTime = Schedule.cron("0 9 * * *", "America/New_York")
```

```ts
// Specific second of each minute
const at15Seconds = Schedule.secondOfMinute(15)
```

```ts
// Specific minute of each hour
const at30Minutes = Schedule.minuteOfHour(30)
```

```ts
// Specific hour of each day
const at9AM = Schedule.hourOfDay(9)
```

```ts
// Specific day of month
const firstOfMonth = Schedule.dayOfMonth(1)
```

```ts
// Specific day of week (1=Monday, 7=Sunday)
const everyMonday = Schedule.dayOfWeek(1)
```
````

---
hide: true

# Custom & State-Based Schedules

Build schedules with custom logic:

````md magic-move {lines: true}
```ts
// Transform inputs to outputs
const mapped = Schedule.fromFunction((error: Error) => error.message)
```

```ts
// Pass through inputs unchanged
const passthrough = Schedule.identity<string>()
```

```ts
// Unfold from initial state
const doubling = Schedule.unfold(1, (n) => n * 2)
// Output: 1, 2, 4, 8, 16, ...
```

```ts
// Full custom schedule with state
const custom = Schedule.makeWithState(
  { count: 0, delay: 100 },
  (now, input, state) => 
    Effect.succeed([
      { count: state.count + 1, delay: state.delay * 2 },
      state.delay,
      state.count < 5 
        ? ScheduleDecision.continue(
            Intervals.make(Chunk.make(Interval.make(now, now + state.delay)))
          )
        : ScheduleDecision.done
    ] as const)
)
```

```ts
// Track elapsed time
const withElapsed = Schedule.elapsed
// Output: 0ms, 100ms, 300ms, 600ms, ...
```
````

---

# Effect-Smol: Constructor Changes

## Removed Constructors

| Original | Migration |
|----------|-----------|
| `stop` | Use `recurs(0)` |
| `count` | Use `forever` |
| `succeed<A>(value)` | Use `unfold` with constant |
| `sync<A>(f)` | Use `unfold` |
| `fromDelay`, `fromDelays` | Use `spaced` + `take` |
| `linear` | Use `unfold` |
| `secondOfMinute`, `minuteOfHour`, `hourOfDay`, `dayOfMonth`, `dayOfWeek` | Use `cron` |

---

# Effect-Smol: Constructor Changes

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
