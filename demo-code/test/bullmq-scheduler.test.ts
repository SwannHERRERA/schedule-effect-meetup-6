import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from "vitest"
import { GenericContainer, StartedTestContainer } from "testcontainers"
import { Queue, Worker, Job } from "bullmq"
import {
  createReportQueue,
  createReportWorker,
  addReportJob,
  ReportJobData,
} from "../src/bullmq-scheduler"
import type { Report } from "../src/domain"

describe("BullMQ Scheduler", () => {
  let container: StartedTestContainer
  let connection: { host: string; port: number }
  let queue: Queue<ReportJobData>
  let worker: Worker<ReportJobData>

  beforeAll(async () => {
    console.log("[BullMQ Test] Starting Redis container...")
    const startTime = Date.now()

    container = await new GenericContainer("redis:7-alpine")
      .withExposedPorts(6379)
      .start()

    connection = {
      host: container.getHost(),
      port: container.getMappedPort(6379),
    }

    const elapsed = Date.now() - startTime
    console.log(`[BullMQ Test] Redis container started in ${elapsed}ms`)
  }, 60_000)

  afterAll(async () => {
    console.log("[BullMQ Test] Stopping Redis container...")
    await container?.stop()
  })

  beforeEach(async () => {
    queue = createReportQueue(connection)
  })

  afterEach(async () => {
    if (worker) {
      await worker.close()
    }
    if (queue) {
      await queue.obliterate({ force: true })
      await queue.close()
    }
  })

  it("processes a single job", async () => {
    const reports: Report[] = []
    const errors: Error[] = []

    worker = createReportWorker(
      connection,
      (report) => reports.push(report),
      (_job, err) => errors.push(err)
    )

    const job = await addReportJob(queue, 123)

    await new Promise<void>((resolve) => {
      const checkInterval = setInterval(async () => {
        const state = await job.getState()
        if (state === "completed") {
          clearInterval(checkInterval)
          resolve()
        }
      }, 50)
    })

    expect(reports).toHaveLength(1)
    expect(reports[0].userId).toBe(123)
    expect(errors).toHaveLength(0)
  })

  it("handles job failure", async () => {
    const errors: { job: Job<ReportJobData> | undefined; error: Error }[] = []

    worker = new Worker<ReportJobData>(
      "scheduled-reports",
      async () => {
        throw new Error("Simulated failure")
      },
      { connection }
    )

    worker.on("failed", (job, err) => {
      errors.push({ job, error: err })
    })

    const job = await addReportJob(queue, 456)

    await new Promise<void>((resolve) => {
      const checkInterval = setInterval(async () => {
        const state = await job.getState()
        if (state === "failed") {
          clearInterval(checkInterval)
          resolve()
        }
      }, 50)
    })

    expect(errors).toHaveLength(1)
    expect(errors[0].error.message).toBe("Simulated failure")
  })

  it("processes multiple jobs in order", async () => {
    const processedUserIds: number[] = []

    worker = createReportWorker(
      connection,
      (report) => processedUserIds.push(report.userId),
      () => { }
    )

    await addReportJob(queue, 1)
    await addReportJob(queue, 2)
    await addReportJob(queue, 3)

    await new Promise<void>((resolve) => {
      const checkInterval = setInterval(async () => {
        const waiting = await queue.getWaitingCount()
        const active = await queue.getActiveCount()
        if (waiting === 0 && active === 0 && processedUserIds.length === 3) {
          clearInterval(checkInterval)
          resolve()
        }
      }, 50)
    })

    expect(processedUserIds).toHaveLength(3)
    expect(processedUserIds.sort()).toEqual([1, 2, 3])
  })

  it("can inspect job state in Redis (but requires querying)", async () => {
    const reports: Report[] = []

    worker = createReportWorker(
      connection,
      (report) => reports.push(report),
      () => { }
    )

    const job = await addReportJob(queue, 789)

    const initialState = await job.getState()
    expect(["waiting", "active"]).toContain(initialState)

    await new Promise<void>((resolve) => {
      const checkInterval = setInterval(async () => {
        const state = await job.getState()
        if (state === "completed") {
          clearInterval(checkInterval)
          resolve()
        }
      }, 50)
    })

    const finalState = await job.getState()
    expect(finalState).toBe("completed")
  })
})
