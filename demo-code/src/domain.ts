export type TaskStatus = "pending" | "running" | "completed" | "failed"

export interface TaskState {
  taskId: string
  userId: number
  status: TaskStatus
  scheduledAt: Date
  completedAt?: Date
  error?: string
}

export interface Report {
  userId: number
  generatedAt: Date
  data: string
}
