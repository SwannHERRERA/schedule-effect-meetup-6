import * as Effect from "effect/Effect"
import * as Schedule from "effect/Schedule"
import { ulid } from "ulid"
import { Redis } from "./redis-service"
import type { TaskState, Report } from "./domain"

const TASKS_KEY = "tasks"

export const persistTask = (task: TaskState) =>
  Effect.gen(function* () {
    const redis = yield* Redis
    yield* redis.hset(
      TASKS_KEY,
      task.taskId,
      JSON.stringify({
        ...task,
        scheduledAt: task.scheduledAt.toISOString(),
        completedAt: task.completedAt?.toISOString(),
      })
    )
  })

export const loadTask = (taskId: string) =>
  Effect.gen(function* () {
    const redis = yield* Redis
    const data = yield* redis.hget(TASKS_KEY, taskId)
    if (!data) return null
    const parsed = JSON.parse(data)
    return {
      ...parsed,
      scheduledAt: new Date(parsed.scheduledAt),
      completedAt: parsed.completedAt ? new Date(parsed.completedAt) : undefined,
    } as TaskState
  })

export const loadPendingTasks = Effect.gen(function* () {
  const redis = yield* Redis
  const allTasks = yield* redis.hgetall(TASKS_KEY)

  return Object.values(allTasks)
    .map((data) => {
      const parsed = JSON.parse(data)
      return {
        ...parsed,
        scheduledAt: new Date(parsed.scheduledAt),
        completedAt: parsed.completedAt ? new Date(parsed.completedAt) : undefined,
      } as TaskState
    })
    .filter((task) => task.status === "pending" || task.status === "running")
})

export const sendReport = (userId: number) =>
  Effect.gen(function* () {
    yield* Effect.log(`Sending report for user ${userId}`)
    yield* Effect.sleep("100 millis")
    const report: Report = {
      userId,
      generatedAt: new Date(),
      data: `Report data for user ${userId}`,
    }
    yield* Effect.log(`Report sent for user ${userId}`)
    return report
  })

export const executeReportTask = (userId: number) =>
  Effect.gen(function* () {
    const taskId = ulid()
    const now = new Date()

    yield* persistTask({ taskId, userId, status: "running", scheduledAt: now })

    const report = yield* sendReport(userId).pipe(
      Effect.tapError(() =>
        persistTask({ taskId, userId, status: "failed", scheduledAt: now })
      )
    )

    yield* persistTask({
      taskId,
      userId,
      status: "completed",
      scheduledAt: now,
      completedAt: new Date(),
    })

    return { taskId, report }
  })

export const scheduledReportTask = (userId: number) =>
  executeReportTask(userId).pipe(Effect.repeat(Schedule.cron("0 9 * * *")))

export const recoverTasks = Effect.gen(function* () {
  const pendingTasks = yield* loadPendingTasks
  yield* Effect.log(`Recovering ${pendingTasks.length} pending tasks`)

  for (const task of pendingTasks) {
    yield* Effect.log(`Re-executing task ${task.taskId} for user ${task.userId}`)
    yield* executeReportTask(task.userId).pipe(
      Effect.catchAll((error) => Effect.log(`Failed to recover task ${task.taskId}: ${error}`))
    )
  }
})
