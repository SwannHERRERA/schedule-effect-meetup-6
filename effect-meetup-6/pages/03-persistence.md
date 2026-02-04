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

<div class="mt-4 text-orange-400">

Multiple abstractions (Queue, Worker, Job). Error handling via events. State hidden in Redis.

</div>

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

<div class="mt-4 text-green-400">

Same patterns. State is explicit. Testable with mock Layer.

</div>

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
