import { Queue, Worker, Job } from "bullmq"
import type { ConnectionOptions } from "bullmq"
import type { Report } from "./domain"

const QUEUE_NAME = "scheduled-reports"

export interface ReportJobData {
  userId: number
}

export const createReportQueue = (connection: ConnectionOptions) =>
  new Queue<ReportJobData>(QUEUE_NAME, { connection })

export const scheduleReport = async (queue: Queue<ReportJobData>, userId: number) => {
  await queue.add("send-report", { userId }, { repeat: { pattern: "0 9 * * *" } })
}

export const addReportJob = (queue: Queue<ReportJobData>, userId: number) =>
  queue.add("send-report", { userId })

export const createReportWorker = (
  connection: ConnectionOptions,
  onComplete: (report: Report, job: Job<ReportJobData>) => void,
  onFailed: (job: Job<ReportJobData> | undefined, err: Error) => void
) => {
  const worker = new Worker<ReportJobData>(
    QUEUE_NAME,
    async (job) => {
      console.log(`[BullMQ] Processing report for user ${job.data.userId}`)
      await new Promise((resolve) => setTimeout(resolve, 100))

      const report: Report = {
        userId: job.data.userId,
        generatedAt: new Date(),
        data: `Report data for user ${job.data.userId}`,
      }

      onComplete(report, job)
      return report
    },
    { connection }
  )

  worker.on("failed", (job, err) => onFailed(job, err))
  return worker
}

export const cleanup = async (queue: Queue, worker: Worker) => {
  await worker.close()
  await queue.close()
}
