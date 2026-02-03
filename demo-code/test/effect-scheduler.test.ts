import { describe, it, expect, beforeEach } from "vitest"
import * as Effect from "effect/Effect"
import * as TestClock from "effect/TestClock"
import * as TestContext from "effect/TestContext"
import * as Fiber from "effect/Fiber"
import * as Layer from "effect/Layer"
import * as Schedule from "effect/Schedule"
import { RedisMock, Redis } from "../src/redis-service"
import { executeReportTask, loadTask, loadPendingTasks, persistTask } from "../src/effect-scheduler"

describe("Effect Scheduler", () => {
  let store: Map<string, string | Map<string, string>>
  let testLayer: Layer.Layer<Redis>

  beforeEach(() => {
    store = new Map()
    testLayer = RedisMock(store)
  })

  it("persists task state through lifecycle", async () => {
    const program = Effect.gen(function* () {
      const result = yield* executeReportTask(123)
      const task = yield* loadTask(result.taskId)

      expect(task).not.toBeNull()
      expect(task?.status).toBe("completed")
      expect(task?.userId).toBe(123)

      return result
    })

    const result = await Effect.runPromise(program.pipe(Effect.provide(testLayer)))

    expect(result.report.userId).toBe(123)
    expect(result.report.data).toContain("123")
  })

  it("tracks running -> completed state transition", async () => {
    const states: string[] = []

    const program = Effect.gen(function* () {
      const redis = yield* Redis
      const taskId = "test-task-123"

      yield* persistTask({ taskId, userId: 456, status: "running", scheduledAt: new Date() })
      const runningData = yield* redis.hget("tasks", taskId)
      if (runningData) states.push(JSON.parse(runningData).status)

      yield* persistTask({ taskId, userId: 456, status: "completed", scheduledAt: new Date(), completedAt: new Date() })
      const completedData = yield* redis.hget("tasks", taskId)
      if (completedData) states.push(JSON.parse(completedData).status)
    })

    await Effect.runPromise(program.pipe(Effect.provide(testLayer)))

    expect(states).toEqual(["running", "completed"])
  })

  it("can load pending tasks for recovery", async () => {
    const program = Effect.gen(function* () {
      yield* persistTask({ taskId: "task-1", userId: 100, status: "pending", scheduledAt: new Date() })
      yield* persistTask({ taskId: "task-2", userId: 200, status: "running", scheduledAt: new Date() })
      yield* persistTask({ taskId: "task-3", userId: 300, status: "completed", scheduledAt: new Date(), completedAt: new Date() })

      return yield* loadPendingTasks
    })

    const pendingTasks = await Effect.runPromise(program.pipe(Effect.provide(testLayer)))

    expect(pendingTasks).toHaveLength(2)
    expect(pendingTasks.map((t) => t.taskId).sort()).toEqual(["task-1", "task-2"])
  })

  it("can test schedule timing with TestClock", async () => {
    let executionCount = 0

    const program = Effect.gen(function* () {
      const fiber = yield* Effect.fork(
        executeReportTask(999).pipe(
          Effect.tap(() => Effect.sync(() => { executionCount++ })),
          Effect.repeat(Schedule.spaced("10 seconds").pipe(Schedule.whileOutput(() => executionCount < 3)))
        )
      )

      yield* TestClock.adjust("10 seconds")
      yield* Effect.yieldNow()
      yield* TestClock.adjust("10 seconds")
      yield* Effect.yieldNow()
      yield* TestClock.adjust("10 seconds")
      yield* Effect.yieldNow()

      yield* Fiber.interrupt(fiber)
    })

    const fullLayer = Layer.merge(testLayer, TestContext.TestContext)
    await Effect.runPromise(program.pipe(Effect.provide(fullLayer)))

    expect(executionCount).toBeGreaterThanOrEqual(1)
  })

  it("handles task failure gracefully", async () => {
    const program = Effect.gen(function* () {
      const taskId = "failing-task"

      yield* persistTask({ taskId, userId: 777, status: "running", scheduledAt: new Date() })
      yield* persistTask({ taskId, userId: 777, status: "failed", scheduledAt: new Date(), error: "Simulated network error" })

      return yield* loadTask(taskId)
    })

    const task = await Effect.runPromise(program.pipe(Effect.provide(testLayer)))

    expect(task?.status).toBe("failed")
    expect(task?.error).toBe("Simulated network error")
  })

  it("uses ULID for task IDs (sortable, unique)", async () => {
    const program = Effect.gen(function* () {
      const result1 = yield* executeReportTask(1)
      yield* Effect.sleep("10 millis")
      const result2 = yield* executeReportTask(2)
      return { id1: result1.taskId, id2: result2.taskId }
    })

    const { id1, id2 } = await Effect.runPromise(program.pipe(Effect.provide(testLayer)))

    expect(id1).toHaveLength(26)
    expect(id2).toHaveLength(26)
    expect(id1 < id2).toBe(true)
  })
})
