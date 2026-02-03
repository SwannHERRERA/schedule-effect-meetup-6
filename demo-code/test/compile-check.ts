import { Schedule, Effect, Duration, Context, Chunk } from "effect"
import * as ScheduleDecision from "effect/ScheduleDecision"
import * as Intervals from "effect/ScheduleIntervals"
import * as Interval from "effect/ScheduleInterval"

// ============================================
// BASIC SCHEDULES
// ============================================

// Run once and stop
const once = Schedule.once

// Run forever, counting recurrences
const forever = Schedule.forever
// Output: 0, 1, 2, 3, ...

// Run exactly N times
const threeTimes = Schedule.recurs(3)
// Output: 0, 1, 2 (then stops)

// Count recurrences with custom output
const count = Schedule.count
// Output: 0, 1, 2, 3, ...

// Always return a constant value
const alwaysTrue = Schedule.succeed(true)

// Return void (for timing only)
const timingOnly = Schedule.asVoid(Schedule.spaced("1 second"))

// ============================================
// DELAY-BASED SCHEDULES
// ============================================

// Fixed interval from start time
// |-----interval-----|-----interval-----|
const fixed = Schedule.fixed("5 seconds")

// Spaced from end of last execution
// action--delay--action--delay--
const spaced = Schedule.spaced("1 second")

// Single delay, run once
const fromDelay = Schedule.fromDelay("100 millis")

// Multiple sequential delays
const customDelays = Schedule.fromDelays(
  "100 millis",    // 1st: 100ms
  "200 millis",    // 2nd: 200ms
  "500 millis"     // 3rd: 500ms
)

// Windowed execution (aligned to time windows)
// |----window----|----window----|
const windowed = Schedule.windowed("10 seconds")

// ============================================
// BACKOFF STRATEGIES
// ============================================

// Exponential backoff: base * factor^n
// 100ms, 200ms, 400ms, 800ms, ...
const exponential = Schedule.exponential("100 millis")

// Custom factor (default is 2)
// 100ms, 150ms, 225ms, 337ms, ...
const customExp = Schedule.exponential("100 millis", 1.5)

// Linear backoff: base * n
// 100ms, 200ms, 300ms, 400ms, ...
const linear = Schedule.linear("100 millis")

// Fibonacci backoff
// 100ms, 100ms, 200ms, 300ms, 500ms, 800ms, ...
const fibonacci = Schedule.fibonacci("100 millis")

// Add jitter to prevent thundering herd
const withJitter = Schedule.exponential("100 millis").pipe(
  Schedule.jittered  // 80%-120% of delay
)

// ============================================
// RECURRENCE LIMITS
// ============================================

// Stop after N recurrences
const limited = Schedule.forever.pipe(
  Schedule.compose(Schedule.recurs(5))
)

// Stop after duration elapsed
const timeBoxed = Schedule.spaced("1 second").pipe(
  Schedule.compose(Schedule.recurUpTo("30 seconds"))
)

// Stop while condition is true
const whileSuccess = Schedule.recurWhile((result: string) => result === "pending")

// Stop until condition is true
const untilError = Schedule.recurUntil((result: string) => result.startsWith("error:"))

// Effectful conditions
const checkApiStatus = Effect.succeed({ ready: true })
const untilApiReady = Schedule.recurUntilEffect(() => 
  checkApiStatus.pipe(Effect.map(status => status.ready))
)

// ============================================
// CRON SCHEDULES
// ============================================

// Full cron expression
const dailyReport = Schedule.cron("0 9 * * *")
// Runs at 9:00 AM every day

// With timezone
const nyTime = Schedule.cron("0 9 * * *", "America/New_York")

// Specific second of each minute
const at15Seconds = Schedule.secondOfMinute(15)

// Specific minute of each hour
const at30Minutes = Schedule.minuteOfHour(30)

// Specific hour of each day
const at9AM = Schedule.hourOfDay(9)

// Specific day of month
const firstOfMonth = Schedule.dayOfMonth(1)

// Specific day of week (1=Monday, 7=Sunday)
const everyMonday = Schedule.dayOfWeek(1)

// ============================================
// CUSTOM & STATE-BASED SCHEDULES
// ============================================

// Transform inputs to outputs
const mapped = Schedule.fromFunction((error: Error) => error.message)

// Pass through inputs unchanged
const passthroughSchedule = Schedule.identity<string>()

// Unfold from initial state
const doubling = Schedule.unfold(1, (n) => n * 2)
// Output: 1, 2, 4, 8, 16, ...

// Full custom schedule with state
interface CustomState {
  count: number
  delay: number
}

const custom = Schedule.makeWithState(
  { count: 0, delay: 100 },
  (now: number, input: unknown, state: CustomState) =>
    Effect.succeed([
      { count: state.count + 1, delay: state.delay * 2 },
      state.delay,
      state.count < 5 
        ? ScheduleDecision.continue(Intervals.make(Chunk.make(Interval.make(now, now + state.delay))))
        : ScheduleDecision.done
    ] as const)
)

// Track elapsed time
const withElapsed = Schedule.elapsed
// Output: 0ms, 100ms, 300ms, 600ms, ...

// ============================================
// SEQUENTIAL COMPOSITION
// ============================================

// Run first, then second (merged outputs)
const sequential = Schedule.recurs(3).pipe(
  Schedule.andThen(Schedule.spaced("1 second"))
)
// 0, 1, 2, then 0, 1, 2, ... every second

// Track which schedule produced output
const tracked = Schedule.recurs(3).pipe(
  Schedule.andThenEither(Schedule.spaced("1 second"))
)
// Right(0), Right(1), Right(2), 
// Left(0), Left(1), Left(2), ...

// Chain: output of first becomes input of second
const chained = Schedule.recurs(5).pipe(
  Schedule.compose(Schedule.fromFunction((n: number) => n * 2))
)
// First produces: 0, 1, 2, 3, 4
// Second receives and transforms each

// ============================================
// PARALLEL COMPOSITION
// ============================================

// Union: continue if either wants to continue
// Uses shorter delay
const union = Schedule.fixed("1 second").pipe(
  Schedule.union(Schedule.recurs(5))
)

// Intersection: continue only if both want to
// Uses longer delay
const intersection = Schedule.fixed("1 second").pipe(
  Schedule.intersect(Schedule.recurs(5))
)
// Stops after 5 iterations

// Zip: combine outputs with custom function
const zipped = Schedule.fixed("1 second").pipe(
  Schedule.zipWith(
    Schedule.recurs(10),
    (delay: number, count: number) => ({ delay, count })
  )
)
// { delay: 1s, count: 0 }, { delay: 1s, count: 1 }, ...

// Zip variants
const zipLeft = Schedule.fixed("1 second").pipe(Schedule.zipLeft(Schedule.recurs(5)))
const zipRight = Schedule.fixed("1 second").pipe(Schedule.zipRight(Schedule.recurs(5)))

// ============================================
// CUSTOM COMBINATIONS
// ============================================

// Union with custom merge function
const customUnion = Schedule.fixed("1 second").pipe(
  Schedule.unionWith(
    Schedule.exponential("100 millis"),
    (intervals1: Intervals.Intervals, intervals2: Intervals.Intervals) => 
      // Custom logic to merge intervals
      intervals1  // Simplified - actual implementation would merge
  )
)

// Intersection with custom merge
const customIntersect = Schedule.fixed("1 second").pipe(
  Schedule.intersectWith(
    Schedule.recurs(5),
    (intervals1: Intervals.Intervals, intervals2: Intervals.Intervals) =>
      // Custom logic: use average delay
      intervals1  // Simplified - actual implementation would average
  )
)

// Both inputs and outputs preserved
const bothInOut = Schedule.fixed("1 second").pipe(
  Schedule.bothInOut(Schedule.recurs(5))
)
// Input: [In1, In2], Output: [Out1, Out2]

// ============================================
// OUTPUT MAPPING
// ============================================

// Map outputs to a different type
const withDelayInfo = Schedule.exponential("100 millis").pipe(
  Schedule.map((delay) => ({ 
    delay, 
    timestamp: Date.now() 
  }))
)

// Effectful output transformation
const withLogging = Schedule.fixed("1 second").pipe(
  Schedule.mapEffect((count: number) => 
    Effect.gen(function* () {
      yield* Effect.log(`Iteration ${count}`)
      return count
    })
  )
)

// Map both input and output
const transformed = Schedule.identity<number>().pipe(
  Schedule.mapBoth({
    onInput: (str: string) => parseInt(str),
    onOutput: (n) => n * 2
  })
)

// Replace output with constant
const alwaysUnit = Schedule.forever.pipe(Schedule.as(void 0))

// Pass through input instead of schedule output
const passthroughMapped = Schedule.fixed("1 second").pipe(Schedule.passthrough)

// ============================================
// INPUT MAPPING
// ============================================

// Transform input before schedule receives it
const adapted = Schedule.recurWhile<number>((n) => n < 10).pipe(
  Schedule.mapInput((str: string) => str.length)
)
// Schedule sees numbers, caller provides strings

// Effectful input transformation
interface User {
  name: string
}
const fetchUser = (id: number): Effect.Effect<User> => 
  Effect.succeed({ name: "John" })

const asyncInput = Schedule.identity<string>().pipe(
  Schedule.mapInputEffect((id: number) =>
    fetchUser(id).pipe(Effect.map(user => user.name))
  )
)

// Transform required context
interface Logger {
  log: (msg: string) => void
}
const LoggerTag = Context.GenericTag<Logger>("Logger")
const loggerService: Logger = { log: (msg) => console.log(msg) }
const LoggerLive = Context.make(LoggerTag, loggerService)

// Transform required context
// Note: mapInputContext transforms the context, not adds services
const withMappedContext = Schedule.identity<string>().pipe(
  Schedule.mapInputContext((ctx) =>
    ctx.pipe(Context.add(LoggerTag, loggerService))
  )
)

// Filter inputs conditionally
const filtered = Schedule.identity<number>().pipe(
  Schedule.check((input, output) => input > 0)
)

// ============================================
// DELAY MODIFICATIONS
// ============================================

// Add computed delay to every interval
const withExtraDelay = Schedule.fixed("1 second").pipe(
  Schedule.addDelay((count: number) => Duration.millis(count * 100))
)
// 1s, 1.1s, 1.2s, 1.3s, ...

// Effectful delay computation
const getSystemLoad = Effect.succeed(0.5)
const adaptiveDelay = Schedule.fixed("1 second").pipe(
  Schedule.addDelayEffect((count: number) =>
    getSystemLoad.pipe(
      Effect.map(load => load > 0.8 ? "2 seconds" : "0 millis")
    )
  )
)

// Modify existing delays
const modified = Schedule.exponential("100 millis").pipe(
  Schedule.delayed((duration) => Duration.times(duration, 1.5))
)
// 150ms, 300ms, 600ms, ...

// Custom delay modification with output context
// Note: modifyDelay receives the schedule output as first param
// For exponential, output is Duration, not number
const contextAware = Schedule.exponential("100 millis").pipe(
  Schedule.modifyDelay((delay: Duration.Duration, _computedDelay) =>
    Duration.lessThan(delay, Duration.seconds(1)) 
      ? delay 
      : Duration.times(delay, 2)
  )
)

// Use schedule's own output as delay
// delayedSchedule expects Schedule<Duration, In, R>
const selfDelayed = Schedule.unfold(100, n => n * 2).pipe(
  Schedule.map((n) => Duration.millis(n)),  // Convert number to Duration
  Schedule.delayedSchedule
)

// ============================================
// JITTER & RANDOMIZATION
// ============================================

// Default jitter: 80% - 120% of interval
const jittered = Schedule.fixed("1 second").pipe(
  Schedule.jittered
)
// Actual delays: 800ms - 1200ms

// Custom jitter range
const conservative = Schedule.fixed("1 second").pipe(
  Schedule.jitteredWith({ min: 0.9, max: 1.1 })
)
// 900ms - 1100ms

// Aggressive jitter for distributed systems
const aggressive = Schedule.exponential("100 millis").pipe(
  Schedule.jitteredWith({ min: 0.5, max: 1.5 })
)
// Prevents thundering herd on recovery

// Combined with other transformations
const robustJittered = Schedule.exponential("100 millis").pipe(
  Schedule.jittered,
  Schedule.compose(Schedule.recurs(10)),
  Schedule.map((delay) => ({ delay, jittered: true }))
)

// ============================================
// COLLECTION & MONITORING
// ============================================

// Collect all inputs
const inputLog = Schedule.collectAllInputs<string>()
// Output: Chunk["a", "b", "c", ...]

// Collect all outputs
const outputLog = Schedule.fixed("1 second").pipe(
  Schedule.collectAllOutputs
)
// Output: Chunk[0, 1, 2, 3, ...]

// Collect while condition holds
const whilePending = Schedule.collectWhile<string>((s) => s === "pending")

// Collect until condition met
const untilSuccess = Schedule.collectUntil<string>((s) => s === "success")

// Count repetitions
const withCount = Schedule.exponential("100 millis").pipe(
  Schedule.repetitions
)
// Output: 0, 1, 2, 3, ... (regardless of original output)

// Get delays instead of outputs
const delays = Schedule.exponential("100 millis").pipe(
  Schedule.delays
)
// Output: 100ms, 200ms, 400ms, ...

// ============================================
// STATE MANAGEMENT
// ============================================

// Reset after period of inactivity
const resettable = Schedule.exponential("100 millis").pipe(
  Schedule.resetAfter("5 seconds")
)
// If no input for 5s, backoff restarts at 100ms

// Reset based on output value
const resetOnError = Schedule.exponential("100 millis").pipe(
  Schedule.resetWhen((delay: Duration.Duration) => 
    Duration.toMillis(delay) > 10000
  )
)

// Fold over outputs
const sum = Schedule.fixed("1 second").pipe(
  Schedule.reduce(0, (acc, count) => acc + count)
)
// Output: 0, 1, 3, 6, 10, ...

// Effectful folding
const effectfulSum = Schedule.fixed("1 second").pipe(
  Schedule.reduceEffect(0, (acc, count) =>
    Effect.succeed(acc + count)
  )
)

// ============================================
// CONDITIONAL EXECUTION
// ============================================

// Stop based on input
const stopOnError = Schedule.fixed("1 second").pipe(
  Schedule.untilInput((input: string) => input.startsWith("error"))
)

// Stop based on output
const stopAfterTen = Schedule.forever.pipe(
  Schedule.untilOutput((count: number) => count >= 10)
)

// Continue while condition holds
const whilePositive = Schedule.identity<number>().pipe(
  Schedule.whileInput((n) => n > 0)
)

// Continue while output condition
const whileSmall = Schedule.exponential("100 millis").pipe(
  Schedule.whileOutput((delay: Duration.Duration) => 
    Duration.lessThan(delay, Duration.seconds(5))
  )
)

// Effectful conditions
const checkHealth = Effect.succeed(false)
const untilHealthy = Schedule.fixed("1 second").pipe(
  Schedule.untilOutputEffect((_: number) => checkHealth)
)

// ============================================
// TAPPING & SIDE EFFECTS
// ============================================

// Tap into inputs
const logInputs = Schedule.identity<string>().pipe(
  Schedule.tapInput((input) =>
    Effect.log(`Received: ${input}`)
  )
)

// Tap into outputs
const logOutputs = Schedule.fixed("1 second").pipe(
  Schedule.tapOutput((count: number) =>
    Effect.log(`Iteration ${count} complete`)
  )
)

// React to decisions
const onDecisionSchedule = Schedule.exponential("100 millis").pipe(
  Schedule.onDecision((delay: Duration.Duration, decision) =>
    Effect.gen(function* () {
      yield* Effect.log(`Delay: ${delay}`)
      if (ScheduleDecision.isDone(decision)) {
        yield* Effect.log("Schedule complete")
      }
    })
  )
)

// Add finalizer
const withCleanup = Schedule.recurs(5).pipe(
  Schedule.ensuring(Effect.log("Schedule finished"))
)

// ============================================
// REAL-WORLD EXAMPLE
// ============================================

const robustRetry = Schedule.exponential("100 millis").pipe(
  // Add jitter to prevent thundering herd
  Schedule.jittered,
  // Cap at 30 seconds max delay
  Schedule.whileOutput((delay: Duration.Duration) => 
    Duration.lessThan(delay, Duration.seconds(30))
  ),
  // Log each attempt (must be before compose which changes output type)
  Schedule.tapOutput((delay: Duration.Duration) => 
    Effect.log(`Retrying after ${delay}ms`)
  ),
  // Transform output before recurs changes it to number
  Schedule.map((delay) => ({ delay, attempt: true })),
  // Limit to 10 attempts - this changes output to number
  Schedule.compose(Schedule.recurs(10))
)

// Usage example (not executed)
const fetchData = Effect.succeed("data")
const result = Effect.retry(
  fetchData,
  robustRetry
)

console.log("All examples compiled successfully!")
