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

# Effect Scheduler

Effect Meetup Paris #6

03.02.2026

<div class="abs-br m-6 text-sm opacity-50">
  Swann Herrera
</div>

---
transition: fade-out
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

<v-click>

<div class="mt-8 text-left">

| Parameter | Description |
|-----------|-------------|
| `Out` | The output value produced each time the schedule runs |
| `In` | The input value the schedule consumes (often `unknown`) |
| `Requirements` | Services/context the schedule needs to run |

</div>

</v-click>


---
layout: two-cols
layoutClass: gap-8
---

# The Problem with Traditional Schedulers

<v-clicks>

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

</v-clicks>

::right::

<v-clicks>

**node-cron** - Callback-based:

```ts
const task = cron.schedule('* * * * *', () => {
  // side effects here
}, { noOverlap: true });

await task.start();
await task.stop();
```

</v-clicks>

---

# What's Wrong Here?


- **Time is implicit** - Uses system clock, no control over "now"
- **Hard to test** - Need `vi.useFakeTimers()` or wait real time
- **Dependencies hidden** - In closures or framework magic
- **Side effects everywhere** - Callbacks execute immediately
- **No composition** - Can't combine schedules easily


<v-click>

<div class="mt-8 p-4 bg-red-500/10 rounded">

How do you test a cron that runs at 3 AM on the last day of the month?

</div>

</v-click>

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

<v-click>

<div class="mt-4 text-orange-400">

Two different mocking mechanisms. Two different mental models. Double the ceremony.

</div>

</v-click>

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

<v-click>

<div class="mt-4 text-green-400">

**Time and services are both dependencies.** Same API. Same mental model. No cleanup needed!

</div>

</v-click>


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

# Live Coding: From Simple Cron to Production-Ready

````md magic-move {lines: true} twoslash
```ts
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
```ts
// Step 2: Switch to repeat + add retry with exponential backoff
const dailyTask = sendDailyReport.pipe(
  Effect.retry(
    Schedule.exponential("1 second")
  ),
  Effect.repeat(Schedule.cron("0 9 * * *"))
)
```

```ts
// Step 3: Limit retry attempts with recurs
const retrySchedule = Schedule.exponential("1 second").pipe(
  Schedule.compose(Schedule.recurs(5))
);

const dailyTask = sendDailyReport.pipe(
  Effect.retry(retrySchedule),
  Effect.repeat(Schedule.cron("0 9 * * *"))
)
```

```ts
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

```ts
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

```ts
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

```ts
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

```ts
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
````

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

# Testing with Vitest

````md magic-move {lines: true}
```ts
// Test with while condition - stops at 3rd attempt
const retrySchedule = Schedule.exponential("100 millis").pipe(
  Schedule.while(({ attempt }) => attempt <= 3)
)

const result = await Effect.runPromise(
  sendDailyReport.pipe(
    Effect.retry(retrySchedule),
    Effect.provide(TestContext.TestContext)
  )
)

expect(attempts).toBe(3)
expect(result).toBe("Report sent successfully")
```

```ts
// Alternative: Using recurs to limit attempts
const retrySchedule = Schedule.exponential("100 millis").pipe(
  Schedule.compose(Schedule.recurs(3))
)

const result = await Effect.runPromise(
  sendDailyReport.pipe(
    Effect.retry(retrySchedule),
    Effect.provide(TestContext.TestContext)
  )
)

expect(attempts).toBe(3)
```

```ts
// Controlling time with TestClock
const fiber = yield* Effect.fork(program)

// Advance time by 100ms (first retry)
yield* TestClock.adjust("100 millis")

// Advance time by 200ms (second retry - exponential)
yield* TestClock.adjust("200 millis")

const result = yield* Fiber.join(fiber)
```

```ts
// Testing schedule behavior with driver
const driver = yield* Schedule.driver(schedule)

const delay1 = yield* driver.next(undefined)
expect(delay1).toBe(100)

const delay2 = yield* driver.next(undefined)
expect(delay2).toBe(200)

const delay3 = yield* driver.next(undefined)
expect(delay3).toBe(400)
```
````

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

<v-click>

<div class="mt-4 text-orange-400">

Multiple abstractions (Queue, Worker, Job). Error handling via events. State hidden in Redis.

</div>

</v-click>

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

<v-click>

<div class="mt-4 text-green-400">

Same patterns. State is explicit. Testable with mock Layer.

</div>

</v-click>

---

# Observability: Stream Superpowers

```ts
const observableRecovery = recoverTasks.pipe(
  Stream.tap(task => Effect.log(`Recovering: ${task.id}`)),

  Stream.tap(task => Metrics.counter("tasks.recovered").increment()),

  Stream.catchAll(error => Effect.logError(`Failed: ${error}`)),

  Stream.throttle({ elements: 10, duration: "1 second" })
)
```

<v-click>

<div class="grid grid-cols-2 gap-4 mt-8">
<div class="p-4 bg-red-500/10 rounded">

**BullMQ**: Events scattered, hard to compose

</div>
<div class="p-4 bg-green-500/10 rounded">

**Effect**: Stream ops, composable, testable

</div>
</div>

</v-click>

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

<v-clicks>

<div>

- **Basic schedules** - Simple recurrence patterns
- **Delay-based** - Time-interval schedules
- **Backoff strategies** - Exponential, linear, fibonacci
- **Recurrence limits** - Control when schedules stop
- **Cron schedules** - Calendar-based timing
- **Custom/state-based** - Build your own logic

</div>

</v-clicks>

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

````md magic-move {lines: true}
```ts
// Exponential backoff: base * factor^n
// 100ms, 200ms, 400ms, 800ms, ...
const exponential = Schedule.exponential("100 millis")
```

```ts
// Custom factor (default is 2)
// 100ms, 150ms, 225ms, 337ms, ...
const customExp = Schedule.exponential("100 millis", 1.5)
```

```ts
// Linear backoff: base * n
// 100ms, 200ms, 300ms, 400ms, ...
const linear = Schedule.linear("100 millis")
```

```ts
// Fibonacci backoff
// 100ms, 100ms, 200ms, 300ms, 500ms, 800ms, ...
const fibonacci = Schedule.fibonacci("100 millis")
```

```ts
// Add jitter to prevent thundering herd
const withJitter = Schedule.exponential("100 millis").pipe(
  Schedule.jittered  // 80%-120% of delay
)
```
````

---

# Recurrence Limits

Control when schedules should stop:

````md magic-move {lines: true}
```ts
// Stop after N recurrences
const limited = Schedule.forever.pipe(
  Schedule.compose(Schedule.recurs(5))
)
```

```ts
// Stop after duration elapsed
const timeBoxed = Schedule.spaced("1 second").pipe(
  Schedule.compose(Schedule.recurUpTo("30 seconds"))
)
```

```ts
// Stop while condition is true
const whileSuccess = Schedule.recurWhile((result: string) => result === "pending")
```

```ts
// Stop until condition is true
const untilError = Schedule.recurUntil((result: string) => result.startsWith("error:"))
```

```ts
// Effectful conditions
const checkApiStatus = Effect.succeed({ ready: true })
const untilApiReady = Schedule.recurUntilEffect(() => 
  checkApiStatus.pipe(Effect.map(status => status.ready))
)
```
````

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

# Schedule Combination Methods

Compose schedules to create complex behaviors:

<v-clicks>

<div>

- **Sequential** - Run schedules one after another
- **Parallel** - Combine schedules running together
- **Custom combinations** - Define your own merge logic

</div>

</v-clicks>

---
hide: true

# Sequential Composition

Run schedules one after another:

````md magic-move {lines: true}
```ts
// Run first, then second (merged outputs)
const sequential = Schedule.recurs(3).pipe(
  Schedule.andThen(Schedule.spaced("1 second"))
)
// 0, 1, 2, then 0, 1, 2, ... every second
```

```ts
// Track which schedule produced output
const tracked = Schedule.recurs(3).pipe(
  Schedule.andThenEither(Schedule.spaced("1 second"))
)
// Right(0), Right(1), Right(2), 
// Left(0), Left(1), Left(2), ...
```

```ts
// Chain: output of first becomes input of second
const chained = Schedule.recurs(5).pipe(
  Schedule.compose(Schedule.fromFunction((n) => n * 2))
)
// First produces: 0, 1, 2, 3, 4
// Second receives and transforms each
```
````

---

# Parallel Composition

Combine schedules running together:

````md magic-move {lines: true}
```ts
// Union: continue if either wants to continue
// Uses shorter delay
const union = Schedule.fixed("1 second").pipe(
  Schedule.union(Schedule.recurs(5))
)
```

```ts
// Intersection: continue only if both want to
// Uses longer delay
const intersection = Schedule.fixed("1 second").pipe(
  Schedule.intersect(Schedule.recurs(5))
)
// Stops after 5 iterations
```

```ts
// Zip: combine outputs with custom function
const zipped = Schedule.fixed("1 second").pipe(
  Schedule.zipWith(
    Schedule.recurs(10),
    (delay, count) => ({ delay, count })
  )
)
// { delay: 1s, count: 0 }, { delay: 1s, count: 1 }, ...
```

```ts
// Zip variants
const zipLeft = Schedule.fixed("1s").pipe(Schedule.zipLeft(Schedule.recurs(5)))
const zipRight = Schedule.fixed("1s").pipe(Schedule.zipRight(Schedule.recurs(5)))
```
````

---

# Custom Combinations

Define your own merge logic:

````md magic-move {lines: true}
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
````

---

# Schedule Transformation Methods

Modify schedules without changing their core behavior:

<v-clicks>

<div>

- **Output mapping** - Transform what the schedule produces
- **Input mapping** - Adapt the schedule to different inputs
- **Delay modifications** - Adjust timing dynamically
- **Jitter/randomization** - Add randomness to delays

</div>

</v-clicks>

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

```ts
// Filter inputs conditionally
const filtered = Schedule.identity<number>().pipe(
  Schedule.check((input, output) => input > 0)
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
hide: true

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

# Sequential Composition

Run schedules one after another:

````md magic-move {lines: true}
```ts
// Run first, then second (merged outputs)
const sequential = Schedule.recurs(3).pipe(
  Schedule.andThen(Schedule.spaced("1 second"))
)
// 0, 1, 2, then 0, 1, 2, ... every second
```

```ts
// Track which schedule produced output
const tracked = Schedule.recurs(3).pipe(
  Schedule.andThenEither(Schedule.spaced("1 second"))
)
// Right(0), Right(1), Right(2),
// Left(0), Left(1), Left(2), ...
```

```ts
// Chain: output of first becomes input of second
const chained = Schedule.recurs(5).pipe(
  Schedule.compose(Schedule.fromFunction((n) => n * 2))
)
// First produces: 0, 1, 2, 3, 4
// Second receives and transforms each
```
````

---

<style>
@import url('https://fonts.googleapis.com/css2?family=Fira+Code:wght@400;500;600&display=swap');

.slidev-code, code, pre {
  font-family: 'Fira Code', monospace !important;
  font-feature-settings: "liga" 1, "calt" 1;
  font-variant-ligatures: common-ligatures;
}
</style>


---
src: ./slides-effect-smol.md
hide: false
---

---

