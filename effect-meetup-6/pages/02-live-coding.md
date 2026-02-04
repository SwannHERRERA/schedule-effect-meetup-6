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

# Testing with Vitest: Dual Clock Control

````md magic-move {lines: true} twoslash
```ts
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
```ts
// Step 2: Retry schedule uses default Clock (separate from SimulationClock)
const retrySchedule = Schedule.exponential("100 millis").pipe(
  Schedule.compose(Schedule.recurs(3))
)

const weatherMonitor = fetchWeather.pipe(
  Effect.retry(retrySchedule)
)
```
```ts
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
````

