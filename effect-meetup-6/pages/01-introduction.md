---
theme: seriph
background: https://cover.sli.dev
title: Effect Scheduler
info: |
  ## Effect Meetup Paris #6
  03.02.2026

  Deep dive into Effect Scheduler
drawings:
  persist: false
transition: slide-left
mdc: true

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
