---
theme: seriph
background: https://cover.sli.dev
title: Effect Scheduler
info: |
  ## Effect Meetup Paris #6
  03.02.2026

  Deep dive into Effect Scheduler
class: text-center
drawings:
  persist: false
transition: slide-left
mdc: true
---

---

# Effect type

```ts
 //      ┌─── Produces a value of type number
 //      │       ┌───── Fails with an Error
 //      │       │      ┌─── Requires no dependencies
         ▼       ▼      ▼
Effect<number, Error, never>
```

---

# Schedule is a State Machine

A `Schedule` describes a recurring process that consumes values of type `In` and produces values of type `Out`.

At its core, a Schedule is an **immutable state machine** that:

- Receives inputs of a specific type
- Produces outputs based on its internal logic
- Transitions between states according to defined rules
- Can be combined, transformed, and composed

---
layout: center
class: text-center
---

# Schedule Type Parameters

<div class="text-left inline-block font-mono text-lg mt-8">

```
          ┌─── The type of output produced by the schedule
          │   ┌─── The type of input consumed by the schedule
          │   │     ┌─── Additional requirements for the schedule
          ▼   ▼     ▼
Schedule<Out, In, Requirements>
```

</div>

<div class="mt-8 text-left">

| Parameter | Description |
|-----------|-------------|
| `Out` | The output value produced each time the schedule runs |
| `In` | The input value the schedule consumes (often `unknown`) |
| `Requirements` | Services/context the schedule needs to run |

</div>

---

# Effect-Smol: New Type Signature

**Effect-Smol** (v4.0+) introduces an explicit `Error` type parameter:

| Aspect | Original Effect | Effect-Smol |
|--------|----------------|-------------|
| **Type** | `Schedule<Out, In, R>` | `Schedule<Output, Input, Error, Env>` |
| **Output** | `Out` | `Output` |
| **Input** | `In` | `Input` |
| **Requirements** | `R` (environment) | `Env` (environment) |
| **Error** | N/A (in step effect) | `Error` (explicit in type) |

**Key Change:** Effect-smol adds explicit `Error` type parameter to the Schedule itself, making error handling more transparent.

---

# Core Interface Changes

```ts {lines: true}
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

---

# Core Interface Changes

```ts {lines: true}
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

---

# Core Interface Changes

```ts {lines: true}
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

---
layout: two-cols
layoutClass: gap-8
---

# The Problem with Traditional Schedulers

**NestJS** - Decorator magic:

```ts
@Injectable()
export class TasksService {
  private readonly logger = new Logger(TasksService.name);

  @Cron('45 * * * * *')
  handleCron() {
    this.logger.debug('Called when second is 45');
  }
}
```

::right::

**node-cron** - Callback-based:

```ts
const task = cron.schedule('* * * * *', () => {
  // side effects here
}, { noOverlap: true });

await task.start();
await task.stop();
```

---

# What's Wrong Here?


- **Time is implicit** - Uses system clock, no control over "now"
- **Hard to test** - Need `vi.useFakeTimers()` or wait real time
- **Dependencies hidden** - In closures or framework magic
- **Side effects everywhere** - Callbacks execute immediately
- **No composition** - Can't combine schedules easily


<div class="mt-8 p-4 bg-red-500/10 rounded">

How do you test a cron that runs at 3 AM on the last day of the month?

</div>

---

# Testing Traditional Schedulers: Two Worlds

```ts
describe('scheduled notification', () => {
  beforeEach(() => {
    vi.useFakeTimers();                           // Mock time (Vitest API)
    vi.mock('./notificationService');             // Mock service (different API!)
  });

  it('sends notification after 1 hour', async () => {
    const mockSend = vi.fn();
    NotificationService.send = mockSend;          // Manual wiring

    vi.advanceTimersByTime(3600000);              // Advance fake time

    expect(mockSend).toHaveBeenCalled();
  });

  afterEach(() => {
    vi.useRealTimers();                           // Don't forget cleanup!
    vi.restoreAllMocks();                         // More cleanup!
  });
});
```

<div class="mt-4 text-orange-400">

Two different mocking mechanisms. Two different mental models. Double the ceremony.

</div>

---

# Testing with Effect: One Unified Approach

```ts
import { Effect, TestClock, TestContext, Layer } from "effect"

const testProgram = Effect.gen(function* () {
  // Advance time - it's just a dependency!
  yield* TestClock.adjust("1 hour")

  // Use notification service - also just a dependency!
  yield* NotificationService.send("Hello!")
})

// Provide EVERYTHING the same way
Effect.runPromise(
  testProgram.pipe(
    Effect.provide(TestContext.TestContext),    // Mock time
    Effect.provide(NotificationService.Mock)    // Mock service
  )
)
```

<div class="mt-4 text-green-400">

**Time and services are both dependencies.** Same API. Same mental model. No cleanup needed!

</div>


---
layout: center
---

# Summary: Why Effect Schedule?

| Feature | NestJS / node-cron | Effect Schedule |
|---------|-------------------|-----------------|
| **Time control** | System clock | Injected / TestClock |
| **Dependencies** | Hidden / Framework | Type-tracked |
| **Testability** | Mock globals | Pure functions |
| **Composition** | Limited | Full combinators |
| **Error handling** | try/catch | Typed errors |


<div class="mt-8 text-center text-xl">

Effect Schedule = **Predictable, Testable, Composable**

</div>

---

# Live Coding: Building a Production Schedule

```ts {lines: true}
const sendDailyReport = Effect.gen(function* () {
  yield* Effect.log("Sending daily report...")
  return "Report sent successfully"
})

// Step 1: Basic cron task with Effect.schedule
const dailyTask = sendDailyReport.pipe(
  Effect.schedule(Schedule.cron("0 9 * * *"))
)

Effect.runPromise(dailyTask)
```

---

# Live Coding: Building a Production Schedule

```ts {lines: true}
// Step 2: Switch to repeat + add retry with exponential backoff
const dailyTask = sendDailyReport.pipe(
  Effect.retry(
    Schedule.exponential("1 second")
  ),
  Effect.repeat(Schedule.cron("0 9 * * *"))
)
```

---

# Live Coding: Building a Production Schedule

```ts {lines: true}
// Step 3: Limit retry attempts with recurs
const retrySchedule = Schedule.exponential("1 second").pipe(
  Schedule.compose(Schedule.recurs(5))
);

const dailyTask = sendDailyReport.pipe(
  Effect.retry(retrySchedule),
  Effect.repeat(Schedule.cron("0 9 * * *"))
)
```

---

# Live Coding: Building a Production Schedule

```ts {lines: true}
// Step 4: Add conditional execution with whileOutput
const retrySchedule = Schedule.exponential("1 second").pipe(
  Schedule.whileOutput((delay) => delay < "10 seconds"),
  Schedule.compose(Schedule.recurs(5))
)

const dailyTask = sendDailyReport.pipe(
  Effect.retry(retrySchedule),
  Effect.repeat(Schedule.cron("0 9 * * *"))
)
```

---

# Live Coding: Building a Production Schedule

```ts {lines: true}
// Step 5: Add jitter to prevent thundering herd
const retrySchedule = Schedule.exponential("1 second").pipe(
  Schedule.jittered,
  Schedule.whileOutput((delay) => delay < "10 seconds"),
  Schedule.compose(Schedule.recurs(5))
)

const dailyTask = sendDailyReport.pipe(
  Effect.retry(retrySchedule),
  Effect.repeat(Schedule.cron("0 9 * * *"))
)
```

---

# Live Coding: Building a Production Schedule

```ts {lines: true}
// Step 6: Add observability with tapOutput
const retrySchedule = Schedule.exponential("1 second").pipe(
  Schedule.jittered,
  Schedule.whileOutput((delay) => delay < "10 seconds"),
  Schedule.compose(Schedule.recurs(5)),
  Schedule.tapOutput((delay) =>
    Console.log(`Retrying after ${delay}ms`)
  )
)

const dailyTask = sendDailyReport.pipe(
  Effect.retry(retrySchedule),
  Effect.repeat(Schedule.cron("0 9 * * *"))
)
```

---

# Live Coding: Building a Production Schedule

```ts {lines: true}
// Step 7: Transform output with map
const retrySchedule = Schedule.exponential("1 second").pipe(
  Schedule.jittered,
  Schedule.whileOutput((delay) => delay < "10 seconds"),
  Schedule.compose(Schedule.recurs(5)),
  Schedule.tapOutput((delay) =>
    Console.log(`Retrying after ${delay}ms`)
  ),
  Schedule.map((delay) => ({
    delay,
    timestamp: Date.now(),
    attempt: true
  }))
)

const dailyTask = sendDailyReport.pipe(
  Effect.retry(retrySchedule),
  Effect.repeat(Schedule.cron("0 9 * * *"))
)
```

---

# Live Coding: Building a Production Schedule

```ts {lines: true}
// Step 8: Full observability with telemetry
const sendDailyReport = Effect.gen(function* () {
  yield* Effect.log("Sending daily report...")
  return "Report sent successfully"
}).pipe(
  Effect.withSpan("send-daily-report")
)

const dailyTask = sendDailyReport.pipe(
  Effect.retry(retrySchedule),
  Effect.repeat(Schedule.cron("0 9 * * *")),
  Effect.withSpan("daily-report-task", {
    attributes: { "task.type": "scheduled", "task.cron": "0 9 * * *" }
  })
)
```

---

# Evolution Summary

## From Simple to Production-Ready

| Step | Feature | Purpose |
|------|---------|---------|
| 1 | `Effect.schedule` + `cron` | Basic scheduling |
| 2 | `Effect.repeat` + `retry` + `exponential` | Handle transient failures |
| 3 | `recurs` | Limit retry attempts |
| 4 | `whileOutput` | Conditional retry logic |
| 5 | `jittered` | Prevent thundering herd |
| 6 | `tapOutput` | Add logging |
| 7 | `map` | Transform outputs |
| 8 | `withSpan` | Full observability |

---

# Key Takeaways

## Effect Schedule Powers

- **Composability**: Build complex schedules from simple pieces
- **Testability**: Pure data - test without mocking time
- **Observability**: Built-in telemetry support
- **Resilience**: Retry, jitter, and backoff strategies
- **Flexibility**: Transform and adapt as needs evolve

---

# Testing with Vitest: Dual Clock Control

```ts {lines: true}
// Step 1: SimulationClock controls "world time" (affects temperature)
const SimulationClock = Context.GenericTag<Clock.Clock>("SimulationClock")
let fetchAttempts = 0

// Temperature depends on SimulationClock hour, fails first 2 attempts
const fetchWeather = Effect.gen(function* () {
  fetchAttempts++
  if (fetchAttempts <= 2) yield* Effect.fail("Network error")

  const simClock = yield* SimulationClock
  const now = yield* simClock.currentTimeMillis
  const hour = new Date(now).getHours()
  return { temp: hour >= 12 && hour < 18 ? 25 : 10, hour }
})
```

---

# Testing with Vitest: Dual Clock Control

```ts {lines: true}
// Step 2: Retry schedule uses default Clock (separate from SimulationClock)
const retrySchedule = Schedule.exponential("100 millis").pipe(
  Schedule.compose(Schedule.recurs(3))
)

const weatherMonitor = fetchWeather.pipe(
  Effect.retry(retrySchedule)
)
```

---

# Testing with Vitest: Dual Clock Control

```ts {lines: true}
it("dual clock: simulation time vs retry timing", () => {
  let simTime = NOON
  const simClock = Clock.make({
    currentTimeMillis: Effect.sync(() => simTime),
    sleep: () => Effect.void
  })
  return Effect.gen(function* () {
    const fiber = yield* weatherMonitor.pipe(
      Effect.provideService(SimulationClock, simClock),
      Effect.fork
    )
    yield* TestClock.adjust("100 millis") // 1st retry
    yield* TestClock.adjust("200 millis") // 2nd retry
    const result = yield* Fiber.join(fiber)
    expect(result.temp).toBe(25)  // Noon (simClock stayed at noon)
    expect(fetchAttempts).toBe(3) // 3 attempts via retries
    simClock.adjust("6 hours")
    fetchAttempts = 0
    const result2 = yield* weatherMonitor.pipe(
      Effect.provideService(SimulationClock, simClock)
    )
    expect(result2.temp).toBe(10)
  }).pipe(Effect.provide(TestContext.TestContext))
})
```

---

# The Server Restart Problem

<div>

- Server crashes or restarts unexpectedly
- In-memory scheduled tasks are **lost**
- Need to **persist** task state somewhere
- Need to **recover** pending tasks on startup

</div>
<div class="mt-8 p-4 bg-orange-500/10 rounded">

How do you ensure a scheduled report runs even after a deploy?

</div>

---

# Traditional Solution: BullMQ

```ts
import { Queue, Worker } from 'bullmq';

const queue = new Queue('scheduled-tasks', { connection: redis });

await queue.add('send-report', { userId: 123 }, {
  repeat: { cron: '0 9 * * *' }
});

const worker = new Worker('scheduled-tasks', async (job) => {
  await sendReport(job.data.userId);
}, { connection: redis });

worker.on('failed', (job, err) => {
  console.error(`Job ${job.id} failed:`, err);
});
```

<div class="mt-4 text-orange-400">

Multiple abstractions (Queue, Worker, Job). Error handling via events. State hidden in Redis.

</div>

---

# Effect: Stream + Redis

```ts
import { Stream, Effect, Schedule } from "effect"

const persistTask = (taskId: string, state: TaskState) =>
  Redis.hset(`tasks:${taskId}`, state)

const loadPendingTasks = Redis.hgetall("tasks:*").pipe(
  Effect.map(tasks => tasks.filter(t => t.status === "pending"))
)

const recoverTasks = Stream.fromEffect(loadPendingTasks).pipe(
  Stream.flatMap(Stream.fromIterable),
  Stream.mapEffect(task => executeTask(task))
)

const scheduledTask = Effect.gen(function* () {
  yield* persistTask(taskId, { status: "running" })
  yield* doWork()
  yield* persistTask(taskId, { status: "completed" })
}).pipe(Effect.repeat(Schedule.cron("0 9 * * *")))
```

<div class="mt-4 text-green-400">

Same patterns. State is explicit. Testable with mock Layer.

</div>

---
layout: center
---

# BullMQ vs Effect Stream+Redis

| Feature | BullMQ | Effect Stream+Redis |
|---------|--------|---------------------|
| **Abstraction** | Queue/Worker/Job | Stream/Effect |
| **State** | Hidden in Redis | Explicit, inspectable |
| **Error handling** | Events | Typed Effect errors |
| **Observability** | Logging callbacks | Stream.tap, compose |
| **Testing** | Needs Redis running | Mock with Layer |
| **Dependencies** | bullmq package | Just redis client |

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

# Basic Schedules

Simple, fundamental recurrence patterns:

```ts {lines: true}
// Run once and stop
const once = Schedule.once
```

---

# Basic Schedules

Simple, fundamental recurrence patterns:

```ts {lines: true}
// Run forever, counting recurrences
const forever = Schedule.forever
// Output: 0, 1, 2, 3, ...
```

---

# Basic Schedules

Simple, fundamental recurrence patterns:

```ts {lines: true}
// Run exactly N times
const threeTimes = Schedule.recurs(3)
// Output: 0, 1, 2 (then stops)
```

---

# Basic Schedules

Simple, fundamental recurrence patterns:

```ts {lines: true}
// Count recurrences with custom output
const count = Schedule.count
// Output: 0, 1, 2, 3, ...
```

---

# Basic Schedules

Simple, fundamental recurrence patterns:

```ts {lines: true}
// Always return a constant value
const alwaysTrue = Schedule.succeed(true)
```

---

# Basic Schedules

Simple, fundamental recurrence patterns:

```ts {lines: true}
// Return void (for timing only)
const timingOnly = Schedule.asVoid(Schedule.spaced("1 second"))
```

---

# Delay-Based Schedules

Control timing with different delay strategies:

```ts {lines: true}
// Fixed interval from start time
// |-----interval-----|-----interval-----|
const fixed = Schedule.fixed("5 seconds")
```

---

# Delay-Based Schedules

Control timing with different delay strategies:

```ts {lines: true}
// Spaced from end of last execution
// action--delay--action--delay--
const spaced = Schedule.spaced("1 second")
```

---

# Delay-Based Schedules

Control timing with different delay strategies:

```ts {lines: true}
// Single delay, run once
const fromDelay = Schedule.fromDelay("100 millis")
```

---

# Delay-Based Schedules

Control timing with different delay strategies:

```ts {lines: true}
// Multiple sequential delays
const customDelays = Schedule.fromDelays(
  "100 millis",    // 1st: 100ms
  "200 millis",    // 2nd: 200ms
  "500 millis"     // 3rd: 500ms
)
```

---

# Delay-Based Schedules

Control timing with different delay strategies:

```ts {lines: true}
// Windowed execution (aligned to time windows)
// |----window----|----window----|
const windowed = Schedule.windowed("10 seconds")
```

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

```ts {lines: true}
// Stop after N recurrences
const limited = Schedule.forever.pipe(
  Schedule.compose(Schedule.recurs(5))
)
// Stop after duration elapsed
const timeBoxed = Schedule.spaced("1 second").pipe(
  Schedule.compose(Schedule.recurUpTo("30 seconds"))
)
```

---

# Recurrence Limits

Control when schedules should stop:

```ts {lines: true}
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

---

# Cron Schedules

Calendar-based scheduling:

```ts {lines: true}
// Full cron expression
const dailyReport = Schedule.cron("0 9 * * *")
// Runs at 9:00 AM every day
```

---

# Cron Schedules

Calendar-based scheduling:

```ts {lines: true}
// With timezone
const nyTime = Schedule.cron("0 9 * * *", "America/New_York")
```

---

# Cron Schedules

Calendar-based scheduling:

```ts {lines: true}
// Specific second of each minute
const at15Seconds = Schedule.secondOfMinute(15)
```

---

# Cron Schedules

Calendar-based scheduling:

```ts {lines: true}
// Specific minute of each hour
const at30Minutes = Schedule.minuteOfHour(30)
```

---

# Cron Schedules

Calendar-based scheduling:

```ts {lines: true}
// Specific hour of each day
const at9AM = Schedule.hourOfDay(9)
```

---

# Cron Schedules

Calendar-based scheduling:

```ts {lines: true}
// Specific day of month
const firstOfMonth = Schedule.dayOfMonth(1)
```

---

# Cron Schedules

Calendar-based scheduling:

```ts {lines: true}
// Specific day of week (1=Monday, 7=Sunday)
const everyMonday = Schedule.dayOfWeek(1)
```

---

# Custom & State-Based Schedules

Build schedules with custom logic:

```ts {lines: true}
// Transform inputs to outputs
const mapped = Schedule.fromFunction((error: Error) => error.message)
```

---

# Custom & State-Based Schedules

Build schedules with custom logic:

```ts {lines: true}
// Pass through inputs unchanged
const passthrough = Schedule.identity<string>()
```

---

# Custom & State-Based Schedules

Build schedules with custom logic:

```ts {lines: true}
// Unfold from initial state
const doubling = Schedule.unfold(1, (n) => n * 2)
// Output: 1, 2, 4, 8, 16, ...
```

---

# Custom & State-Based Schedules

Build schedules with custom logic:

```ts {lines: true}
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

---

# Custom & State-Based Schedules

Build schedules with custom logic:

```ts {lines: true}
// Track elapsed time
const withElapsed = Schedule.elapsed
// Output: 0ms, 100ms, 300ms, 600ms, ...
```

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

---

# Schedule Combination Methods

Compose schedules to create complex behaviors:

- **Sequential** - Run schedules one after another
- **Parallel** - Combine schedules running together
- **Custom combinations** - Define your own merge logic

---

# Combined Visualization

<img src="/images/combined_fibonacci_linear.png" class="w-3/7 mx-auto mt-6" />

---

# Parallel Composition - Union

Combine schedules running together - continues if **either** wants to continue (uses shorter delay):

```ts
// Union: Weekdays OR Weekends = Every day!
const everyDay = Schedule.cron("0 9 * * 1-5").pipe(  // 9 AM weekdays
  Schedule.union(Schedule.cron("0 10 * * 0,6"))      // 10 AM weekends
)
// Runs at 9 AM Mon-Fri, 10 AM Sat-Sun
```

---

# Parallel Composition - Intersection

Continue only if **both** want to continue (uses longer delay):

```ts
// Intersection: Business hours AND Weekdays only
const businessHoursWeekdays = Schedule.cron("0 9-17 * * *").pipe(
  Schedule.intersect(Schedule.cron("0 * * * 1-5"))
)
// Runs every hour from 9 AM to 5 PM, Monday to Friday only
```

---

<img src="/images/sequential_fibonacci_linear.png" class="w-3/7 mx-auto mt-6" />

---

# Sequential Composition

Run schedules one after another:

```ts
// Fibonacci backoff until delay > 14 seconds, then switch to linear
const smartRetry = Schedule.fibonacci("100 millis").pipe(
  Schedule.andThen(
    Schedule.recurWhile((delay) => delay < "14 seconds")
  ),
  Schedule.andThen(Schedule.linear("15 seconds"))
)
// 100ms, 100ms, 200ms, 300ms, 500ms, 800ms, 1.3s, 2.1s, 3.4s, 5.5s, 8.9s
// Then: 15s, 30s, 45s, 60s, ...
```

---

# Custom Combinations

Define your own merge logic:

```ts
// Union with custom merge function
const customUnion = Schedule.fixed("1 second").pipe(
  Schedule.unionWith(
    Schedule.exponential("100 millis"),
    (intervals1, intervals2) => intervals1
  )
)
```

```ts
// Intersection with custom merge
const customIntersect = Schedule.fixed("1 second").pipe(
  Schedule.intersectWith(
    Schedule.recurs(5),
    (intervals1, intervals2) => intervals1
  )
)
```

```ts
// Both inputs and outputs preserved
const bothInOut = Schedule.fixed("1s").pipe(
  Schedule.bothInOut(Schedule.recurs(5))
)
// Input: [In1, In2], Output: [Out1, Out2]
```

---

# Effect-Smol: Combination Changes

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

## Removed Methods

- `intersectWith` → Use `bothWith`
- `bothInOut` → Use `both` with `map`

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

```ts {lines: true}
// Map outputs to a different type
const withDelayInfo = Schedule.exponential("100 millis").pipe(
  Schedule.map((delay) => ({
    delay,
    timestamp: Date.now()
  }))
)
```

---

# Output Mapping

Transform what the schedule produces:

```ts {lines: true}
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

---

# Output Mapping

Transform what the schedule produces:

```ts {lines: true}
// Map both input and output
const transformed = Schedule.identity<number>().pipe(
  Schedule.mapBoth({
    onInput: (str: string) => parseInt(str),
    onOutput: (n) => n * 2
  })
)
```

---

# Output Mapping

Transform what the schedule produces:

```ts {lines: true}
// Replace output with constant
const alwaysUnit = Schedule.forever.pipe(Schedule.as(void 0))
```

---

# Output Mapping

Transform what the schedule produces:

```ts {lines: true}
// Pass through input instead of schedule output
const passthrough = Schedule.fixed("1s").pipe(Schedule.passthrough)
```

---

# Input Mapping

Adapt schedules to different input types:

```ts {lines: true}
// Transform input before schedule receives it
const adapted = Schedule.recurWhile<number>((n) => n < 10).pipe(
  Schedule.mapInput((str: string) => str.length)
)
// Schedule sees numbers, caller provides strings
```

---

# Input Mapping

Adapt schedules to different input types:

```ts {lines: true}
// Effectful input transformation
const asyncInput = Schedule.identity<string>().pipe(
  Schedule.mapInputEffect((id: number) =>
    fetchUser(id).pipe(Effect.map(user => user.name))
  )
)
```

---

# Input Mapping

Adapt schedules to different input types:

```ts {lines: true}
// Transform required context
const withMappedContext = Schedule.identity<string>().pipe(
  Schedule.mapInputContext((ctx) =>
    ctx.pipe(Context.add(LoggerLive))
  )
)
```

---

# Delay Modifications

Adjust timing dynamically:

```ts {lines: true}
// Add computed delay to every interval
const withExtraDelay = Schedule.fixed("1 second").pipe(
  Schedule.addDelay((count: number) => Duration.millis(count * 100))
)
// 1s, 1.1s, 1.2s, 1.3s, ...
```

---

# Delay Modifications

Adjust timing dynamically:

```ts {lines: true}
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

---

# Delay Modifications

Adjust timing dynamically:

```ts {lines: true}
// Modify existing delays
const modified = Schedule.exponential("100 millis").pipe(
  Schedule.delayed((duration) => Duration.times(duration, 1.5))
)
// 150ms, 300ms, 600ms, ...
```

---

# Delay Modifications

Adjust timing dynamically:

```ts {lines: true}
// Custom delay modification with output context
const contextAware = Schedule.exponential("100 millis").pipe(
  Schedule.modifyDelay((delay: Duration.Duration, _computedDelay) =>
    Duration.lessThan(delay, Duration.seconds(1))
      ? delay
      : Duration.times(delay, 2)
  )
)
```

---

# Delay Modifications

Adjust timing dynamically:

```ts {lines: true}
// Use schedule's own output as delay
const selfDelayed = Schedule.unfold(100, n => n * 2).pipe(
  Schedule.map((n) => Duration.millis(n)),
  Schedule.delayedSchedule
)
```

---

# Jitter & Randomization

Add randomness to prevent synchronization:

```ts {lines: true}
// Default jitter: 80% - 120% of interval
const jittered = Schedule.fixed("1 second").pipe(
  Schedule.jittered
)
// Actual delays: 800ms - 1200ms
```

---

# Jitter & Randomization

Add randomness to prevent synchronization:

```ts {lines: true}
// Custom jitter range
const conservative = Schedule.fixed("1 second").pipe(
  Schedule.jitteredWith({ min: 0.9, max: 1.1 })
)
// 900ms - 1100ms
```

---

# Jitter & Randomization

Add randomness to prevent synchronization:

```ts {lines: true}
// Aggressive jitter for distributed systems
const aggressive = Schedule.exponential("100 millis").pipe(
  Schedule.jitteredWith({ min: 0.5, max: 1.5 })
)
// Prevents thundering herd on recovery
```

---

# Jitter & Randomization

Add randomness to prevent synchronization:

```ts {lines: true}
// Combined with other transformations
const robust = Schedule.exponential("100 millis").pipe(
  Schedule.jittered,
  Schedule.compose(Schedule.recurs(10)),
  Schedule.map((delay) => ({ delay, jittered: true }))
)
```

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

---

# Collection & Monitoring

Track schedule execution:

```ts {lines: true}
// Collect all inputs
const inputLog = Schedule.collectAllInputs<string>()
// Output: Chunk["a", "b", "c", ...]
```

---

# Collection & Monitoring

Track schedule execution:

```ts {lines: true}
// Collect all outputs
const outputLog = Schedule.fixed("1s").pipe(
  Schedule.collectAllOutputs
)
// Output: Chunk[0, 1, 2, 3, ...]
```

---

# Collection & Monitoring

Track schedule execution:

```ts {lines: true}
// Collect while condition holds
const whilePending = Schedule.collectWhile<string>((s) => s === "pending")
```

---

# Collection & Monitoring

Track schedule execution:

```ts {lines: true}
// Collect until condition met
const untilSuccess = Schedule.collectUntil<string>((s) => s === "success")
```

---

# Collection & Monitoring

Track schedule execution:

```ts {lines: true}
// Count repetitions
const withCount = Schedule.exponential("100 millis").pipe(
  Schedule.repetitions
)
// Output: 0, 1, 2, 3, ... (regardless of original output)
```

---

# Collection & Monitoring

Track schedule execution:

```ts {lines: true}
// Get delays instead of outputs
const delays = Schedule.exponential("100 millis").pipe(
  Schedule.delays
)
// Output: 100ms, 200ms, 400ms, ...
```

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

# State Management

Control schedule state:

```ts {lines: true}
// Reset after period of inactivity
const resettable = Schedule.exponential("100 millis").pipe(
  Schedule.resetAfter("5 seconds")
)
// If no input for 5s, backoff restarts at 100ms
```

---

# State Management

Control schedule state:

```ts {lines: true}
// Reset based on output value
const resetOnError = Schedule.exponential("100 millis").pipe(
  Schedule.resetWhen((delay) => delay > "10 seconds")
)
```

---

# State Management

Control schedule state:

```ts {lines: true}
// Fold over outputs
const sum = Schedule.fixed("1s").pipe(
  Schedule.reduce(0, (acc, count) => acc + count)
)
// Output: 0, 1, 3, 6, 10, ...
```

---

# State Management

Control schedule state:

```ts {lines: true}
// Effectful folding
const effectfulSum = Schedule.fixed("1s").pipe(
  Schedule.reduceEffect(0, (acc, count) =>
    Effect.succeed(acc + count)
  )
)
```

---

# Conditional Execution

Add stopping conditions:

```ts {lines: true}
// Stop based on input
const stopOnError = Schedule.fixed("1s").pipe(
  Schedule.untilInput((input: string) => input.startsWith("error"))
)
```

---

# Conditional Execution

Add stopping conditions:

```ts {lines: true}
// Stop based on output
const stopAfterTen = Schedule.forever.pipe(
  Schedule.untilOutput((count) => count >= 10)
)
```

---

# Conditional Execution

Add stopping conditions:

```ts {lines: true}
// Continue while condition holds
const whilePositive = Schedule.identity<number>().pipe(
  Schedule.whileInput((n) => n > 0)
)
```

---

# Conditional Execution

Add stopping conditions:

```ts {lines: true}
// Continue while output condition
const whileSmall = Schedule.exponential("100 millis").pipe(
  Schedule.whileOutput((delay) => delay < "5 seconds")
)
```

---

# Conditional Execution

Add stopping conditions:

```ts {lines: true}
// Effectful conditions
const untilHealthy = Schedule.fixed("1 second").pipe(
  Schedule.untilOutputEffect((_) => checkHealth())
)
```

---

# Tapping & Side Effects

Observe schedule execution:

```ts {lines: true}
// Tap into inputs
const logInputs = Schedule.identity<string>().pipe(
  Schedule.tapInput((input) =>
    Effect.log(`Received: ${input}`)
  )
)
```

---

# Tapping & Side Effects

Observe schedule execution:

```ts {lines: true}
// Tap into outputs
const logOutputs = Schedule.fixed("1s").pipe(
  Schedule.tapOutput((count) =>
    Effect.log(`Iteration ${count} complete`)
  )
)
```

---

# Tapping & Side Effects

Observe schedule execution:

```ts {lines: true}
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

---

# Tapping & Side Effects

Observe schedule execution:

```ts {lines: true}
// Add finalizer
const withCleanup = Schedule.recurs(5).pipe(
  Schedule.ensuring(Effect.log("Schedule finished"))
)
```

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
