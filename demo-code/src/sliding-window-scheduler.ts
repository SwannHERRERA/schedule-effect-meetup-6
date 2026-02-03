import { Console, Duration, Effect, Schedule } from "effect-smol";
/**
 * A sliding window rate limiter that allows maxExecutions within a sliding time window.
 * 
 * How it works:
 * - Maintains a list of execution timestamps within the window
 * - On each execution, removes timestamps older than (now - windowMs)
 * - If count < maxExecutions: execute immediately (delay = 0)
 * - If count >= maxExecutions: wait until oldest timestamp falls out of window
 * 
 * This is a TRUE sliding window - it continuously tracks the last windowMs of activity.
 */
const slidingWindowRateLimit = (
  maxExecutions: number,
  windowMs: number
): Schedule.Schedule<number, unknown, never, never> =>
  Schedule.fromStepWithMetadata(
    Effect.sync(() => {
      // Track execution timestamps within the sliding window
      const executionTimes: Array<number> = []
      return (metadata) =>
        Effect.sync(() => {
          const now = metadata.now

          // Remove executions that fell outside the sliding window
          const cutoff = now - windowMs
          while (executionTimes.length > 0 && executionTimes[0]! < cutoff) {
            executionTimes.shift()
          }
          // Check if we're within the rate limit
          if (executionTimes.length < maxExecutions) {
            // We can execute immediately
            executionTimes.push(now)
            return [executionTimes.length, Duration.zero] as [number, Duration.Duration]
          }
          // Rate limit hit - calculate wait time until oldest execution expires
          const oldestExecution = executionTimes[0]!
          const waitTimeMs = Math.max(0, (oldestExecution + windowMs) - now)
          const delay = Duration.millis(waitTimeMs)

          // IMPORTANT: We still record this execution attempt
          // The actual execution will happen after the delay
          executionTimes.push(now + waitTimeMs)

          return [executionTimes.length, delay] as [number, Duration.Duration]
        })
    })
  )
/**
 * Demo: Sliding Window Rate Limiter in Action
 */
export const demoSlidingWindowRateLimit = Effect.gen(function* () {
  yield* Console.log("\n=== Sliding Window Rate Limiter Demo ===")
  yield* Console.log(`Limit: 3 executions per 2-second window\n`)

  let count = 0
  const startTime = Date.now()

  const results = yield* Effect.repeat(
    Effect.gen(function* () {
      count++
      const elapsed = Date.now() - startTime
      yield* Console.log(`[${elapsed.toString().padStart(4)}ms] Execution ${count}`)
      return `exec-${count}`
    }),
    slidingWindowRateLimit(3, 2000).pipe(
      Schedule.take(8), // Try to execute 8 times
      Schedule.tapOutput((currentCount) => {
        const elapsed = Date.now() - startTime
        return Console.log(`[${elapsed.toString().padStart(4)}ms] Window count: ${currentCount}`)
      })
    )
  )

  const totalTime = Date.now() - startTime
  yield* Console.log(`\nCompleted ${results.length} executions in ${totalTime}ms`)
  yield* Console.log("Expected: First 3 immediate, then ~2s wait for each subsequent group of 3")
})
