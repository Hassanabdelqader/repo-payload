> Source: https://payloadcms.com/docs/jobs-queue/overview, /quick-start-example, /tasks, /workflows, /jobs, /queues, /schedules (Payload CMS v3, fetched 2026-06-13)

# Payload CMS v3 — Jobs Queue

The Jobs Queue lets you offload work from the request/response cycle: run expensive logic outside hooks, schedule future work, and run heavy operations on separate compute. It is built on four concepts.

## Core Concepts

| Concept | Meaning |
| --- | --- |
| **Task** | A strongly-typed function performing isolated business logic. Has a `slug` and a `handler`. Registered in `jobs.tasks`. |
| **Workflow** | An optional way to *combine multiple tasks together* so the chain can be gracefully retried from the point of failure. Registered in `jobs.workflows`. |
| **Job** | An individual instance of a Task or Workflow scheduled for execution. Stored in the `payload-jobs` collection. |
| **Queue** | A named grouping of Jobs, executed in the order they were added. Default queue name is `default`. |

**Two-phase model — this is the #1 source of confusion:** *Queuing* a job (putting it into the `payload-jobs` collection) and *running* it (executing the handler) are independent. Defining a `schedule` only **queues**; you still need a **runner** (`autoRun`, the bin script, or the REST endpoint) with a **matching queue name** to actually execute.

---

## The `jobs` Config

Configured under `jobs` in `buildConfig`. Key properties:

```typescript
import { buildConfig } from 'payload'

export default buildConfig({
  jobs: {
    tasks: [/* TaskConfig[] */],
    workflows: [/* WorkflowConfig[] */],

    // Run queued jobs automatically inside the Next.js process (dedicated servers only)
    autoRun: [
      { cron: '*/5 * * * *', queue: 'default', limit: 50 },
      { cron: '* * * * *', queue: 'nightly', limit: 100 },
    ],

    // Gate autoRun at runtime (e.g. only on worker instances)
    shouldAutoRun: async (payload) => {
      return process.env.ENABLE_JOB_WORKERS === 'true'
    },

    // Access control for queue / run / cancel operations
    access: {
      queue: ({ req }) => req.user?.roles?.includes('admin'),
      run: ({ req }) => req.user?.roles?.includes('admin'),
      cancel: ({ req }) => req.user?.roles?.includes('admin'),
    },

    // Opt into concurrency keys
    enableConcurrencyControl: true,

    // Processing order across queues (default FIFO = 'createdAt')
    processingOrder: '-createdAt', // LIFO globally

    // Customize the auto-generated payload-jobs collection
    jobsCollectionOverrides: ({ defaultJobsCollection }) => {
      if (!defaultJobsCollection.admin) {
        defaultJobsCollection.admin = {}
      }
      defaultJobsCollection.admin.hidden = false // show in admin UI
      return defaultJobsCollection
    },
  },
})
```

### `processingOrder` variants

```typescript
// Per-queue
processingOrder: {
  default: 'createdAt',          // FIFO
  queues: {
    nightly: '-createdAt',       // LIFO
    myQueue: '-createdAt',
  },
}

// Dynamic
processingOrder: ({ queue }) => {
  if (queue === 'myQueue') return '-createdAt'
  return 'createdAt'
}
```

---

## Defining a Task

A Task is registered in `jobs.tasks`. Options:

| Option | Description |
| --- | --- |
| `slug` | Unique identifier (unique among **both** tasks and workflows). |
| `handler` | Async function, or a string `path#exportName` to a function file. |
| `inputSchema` | Field schema defining input parameters (drives generated TS types). |
| `outputSchema` | Field schema defining the output structure. |
| `label` | Human-readable name. |
| `interfaceName` | Custom generated interface name (default `Task` + capitalized slug). |
| `retries` | Number of automatic retries on failure (or an object — see below). |
| `onSuccess` | Callback when the task succeeds. |
| `onFail` | Callback when the task fails. |
| `concurrency` | Control exclusive execution via matching keys. |
| `schedule` | Cron-based automatic queuing (see Schedules). |

### Full task example

```typescript
import type { TaskConfig } from 'payload'

export default buildConfig({
  jobs: {
    tasks: [
      {
        retries: 2,
        slug: 'createPost',
        inputSchema: [
          {
            name: 'title',
            type: 'text',
            required: true,
          },
        ],
        outputSchema: [
          {
            name: 'postID',
            type: 'text',
            required: true,
          },
        ],
        handler: async ({ input, job, req }) => {
          const newPost = await req.payload.create({
            collection: 'post',
            req,
            data: {
              title: input.title,
            },
          })
          return {
            output: {
              postID: newPost.id,
            },
          }
        },
      } as TaskConfig<'createPost'>,
    ],
  },
})
```

**Handler contract:**
- Must return an object with an `output` key.
- Receives `{ input, job, req }` (and `tasks`, `inlineTask` for nesting).
- Throw with a descriptive message to fail the task and trigger retries.

### Error handling & cancelling retries

```typescript
handler: async ({ input, req }) => {
  if (input.amount !== order.total) {
    throw new Error(
      `Amount mismatch: expected ${order.total}, received ${input.amount}`,
    )
  }
  // Continue processing...
}
```

Prevent further retries by throwing `JobCancelledError`:

```typescript
throw new JobCancelledError('Job was cancelled')
```

### Retry restoration

`retries` can be an object controlling whether cached task output is restored on re-run:

```typescript
retries: {
  shouldRestore: false, // always re-run, ignore cached output
}

// Or conditionally:
retries: {
  shouldRestore: ({ input }) => new Date(input.someDate) <= new Date(),
}
```

### Handler in a separate file (production / serverless transpilation)

```typescript
// payload.config.ts
handler: path.resolve(dirname, 'src/tasks/createPost.ts') + '#createPostHandler',
```

```typescript
// src/tasks/createPost.ts
import type { TaskHandler } from 'payload'

export const createPostHandler: TaskHandler<'createPost'> = async ({
  input,
  job,
  req,
}) => {
  // Implementation
}
```

---

## Workflows

A Workflow chains tasks so it can be retried from the point of failure: on retry, completed tasks return cached output immediately and only the failed task + subsequent ones re-execute.

| Option | Purpose |
| --- | --- |
| `slug` | Unique identifier across all tasks and workflows. |
| `handler` | Orchestration function; receives `job`, `tasks`, `inlineTask`. |
| `inputSchema` | Field schema for workflow input (generates TS types). |
| `label` | Display name. |
| `interfaceName` | Custom interface name (default `Workflow` + capitalized slug). |
| `queue` | Optional queue assignment (defaults to `default`). |
| `retries` | Workflow-level retry limit; **overrides** task retry counts when set. |
| `concurrency` | Ensures jobs with matching keys run sequentially. |

### Chaining predefined tasks

```typescript
import type { WorkflowConfig } from 'payload'

export default buildConfig({
  jobs: {
    workflows: [
      {
        slug: 'createPostAndUpdate',
        inputSchema: [
          {
            name: 'title',
            type: 'text',
            required: true,
          },
        ],
        handler: async ({ job, tasks }) => {
          const output = await tasks.createPost('1', {
            input: {
              title: job.input.title,
            },
          })

          await tasks.updatePost('2', {
            input: {
              post: job.taskStatus.createPost['1'].output.postID,
              title: job.input.title + '2',
            },
          })
        },
      } as WorkflowConfig<'updatePost'>,
    ],
  },
})
```

**Gotcha:** The task ID (the first arg, e.g. `'1'`) must stay consistent across retries — it is the cache key. Prefer semantic IDs like `'send-welcome-email'`.

### Inline task runner

For one-off tasks not registered in config:

```typescript
handler: async ({ job, tasks, inlineTask }) => {
  const output = await tasks.createPost('1', {
    input: {
      title: job.input.title,
    },
  })

  const { newPost } = await inlineTask('2', {
    task: async ({ req }) => {
      const newPost = await req.payload.update({
        collection: 'post',
        id: '2',
        req,
        retries: 3,
        data: {
          title: 'updated!',
        },
      })
      return {
        output: {
          newPost,
        },
      }
    },
  })
}
```

**Gotcha:** Inline task outputs are **not** TypeScript-typed; they are stored untyped under `job.taskStatus.inline['taskId']`.

### Accessing task output (two ways)

```typescript
// 1) From job.taskStatus
const docId = job.taskStatus.createDocument['create-doc'].output.documentId

// 2) From the return value
const result = await tasks.createDocument('create-doc', {
  input: { title: 'My Document' },
})
const docId2 = result.output.documentId
```

`taskStatus` shape:

```typescript
job.taskStatus = {
  [taskSlug]: {
    [taskId]: {
      input: { /* passed input */ },
      output: { /* returned output */ },
      complete: true,
      totalTried: 1,
    },
  },
}
```

### Retry behavior
- **Workflow `retries`** caps total failures before the whole workflow aborts.
- If the workflow `retries` is undefined, each task uses its own `retries`.
- Setting workflow `retries: 0` disables all task retries and fails immediately.

### Concurrency control

Enable globally, then key per workflow:

```typescript
export default buildConfig({
  jobs: { enableConcurrencyControl: true },
})
```

```typescript
{
  slug: 'syncDocument',
  inputSchema: [{ name: 'documentId', type: 'text', required: true }],
  concurrency: ({ input }) => `sync:${input.documentId}`,
  handler: async ({ job, inlineTask }) => {
    await inlineTask('fetch-and-update', {
      task: async ({ req }) => {
        const doc = await req.payload.findByID({
          collection: 'posts',
          id: job.input.documentId,
        })
        await req.payload.update({
          collection: 'posts',
          id: job.input.documentId,
          data: { syncedAt: new Date().toISOString() },
        })
        return { output: { synced: true } }
      },
    })
  },
}
```

Advanced concurrency object:

```typescript
concurrency: {
  key: ({ input, queue }) => `my-key:${input.resourceId}`,
  exclusive: true,   // one job at a time (default true)
  supersedes: false, // delete older pending jobs (default false)
}
```

**Gotcha:** Concurrency keys are global across queues by default — include the queue name in the key for per-queue isolation.

---

## Jobs — Queuing

`payload.jobs.queue()` creates and enqueues a Job. Input types are inferred from the Task/Workflow definition.

```typescript
// Queue a workflow
const createdJob = await payload.jobs.queue({
  workflow: 'createPostAndUpdate',
  input: { title: 'my title' },
})

// Queue a single task
const createdJob = await payload.jobs.queue({
  task: 'createPost',
  input: { title: 'my title' },
})
```

### Queue options

```typescript
await payload.jobs.queue({
  task: 'sendEmail',
  input: { userId: '123' },
  waitUntil: new Date('2024-12-25T00:00:00Z'), // run no earlier than this
  queue: 'high-priority',                       // named queue (default 'default')
  log: [
    { message: 'Email queued by admin', createdAt: new Date().toISOString() },
  ],
})
```

- `waitUntil` — schedule one-time future execution.
- `queue` — route to a named queue.
- `log` — seed custom log entries.
- `processingOrder` — override ordering for this job.
- `req` + `overrideAccess: false` — apply access control.

### Where to queue from

**Collection hook:**

```typescript
{
  slug: 'posts',
  hooks: {
    afterChange: [
      async ({ req, doc, operation }) => {
        if (operation === 'update' && doc.status === 'published') {
          await req.payload.jobs.queue({
            task: 'notifySubscribers',
            input: { postId: doc.id },
          })
        }
      },
    ],
  },
}
```

**Custom endpoint:**

```typescript
export const POST = async (req: PayloadRequest) => {
  const job = await req.payload.jobs.queue({
    workflow: 'generateMonthlyReport',
    input: { month: new Date().getMonth(), year: new Date().getFullYear() },
  })
  return Response.json({ message: 'Report generation queued', jobId: job.id })
}
```

**Server action:**

```typescript
'use server'
import { getPayload } from 'payload'
import config from '@payload-config'

export async function scheduleEmail(userId: string) {
  const payload = await getPayload({ config })
  await payload.jobs.queue({ task: 'sendEmail', input: { userId } })
}
```

### Checking status / cancelling

```typescript
const updatedJob = await payload.findByID({ collection: 'payload-jobs', id: job.id })
console.log(updatedJob.completedAt, updatedJob.hasError, updatedJob.taskStatus)

// Cancel
await payload.jobs.cancelByID({ id: createdJob.id })
await payload.jobs.cancel({ where: { workflowSlug: { equals: 'createPost' } } })
```

Cancelling a running job is graceful: the current task finishes, but no subsequent tasks run.

### Access control note
Local API job operations **bypass** access control by default. To enforce it:

```typescript
const req = await createLocalReq({ user }, payload)
await payload.jobs.queue({
  workflow: 'createPost',
  input: { title: 'My Post' },
  overrideAccess: false,
  req,
})
```

---

## Running Jobs (Queues)

A queue is a grouping of jobs executed in the order added. There are four ways to run jobs.

### 1. Bin script (recommended for dedicated servers)

Runs in a separate process so job work does not affect API latency.

```bash
pnpm payload jobs:run                                  # default queue
pnpm payload jobs:run --queue myQueue --limit 15
pnpm payload jobs:run --cron "*/5 * * * *" --queue myQueue
pnpm payload jobs:run --cron "*/5 * * * *" --queue myQueue --handle-schedules  # queue + run
pnpm payload jobs:run --all-queues
```

### 2. `autoRun` (runs inside Next.js — dedicated servers only)

`autoRun` only **runs** already-queued jobs; it never queues new ones.

```typescript
export default buildConfig({
  jobs: {
    autoRun: [
      { cron: '*/5 * * * *', queue: 'default', limit: 50 },
      { cron: '* * * * *',  queue: 'nightly', limit: 100 },
    ],
    shouldAutoRun: async (payload) => true, // return false to disable
  },
})
```

**Gotcha:** Do NOT use `autoRun` on serverless platforms (Vercel, Lambda) — instances shut down between requests and long-running background processes are unsupported.

### 3. REST endpoint (serverless)

Built-in endpoints:

```
GET /api/payload-jobs/run?limit=100&queue=nightly
GET /api/payload-jobs/run?allQueues=true
```

Query params: `limit` (default 10), `queue` (default `default`), `allQueues`.

```typescript
await fetch('/api/payload-jobs/run?limit=100&queue=nightly', {
  method: 'GET',
  headers: { Authorization: `Bearer ${token}` },
})
```

**Vercel Cron** (`vercel.json`):

```json
{
  "crons": [
    { "path": "/api/payload-jobs/run", "schedule": "*/5 * * * *" }
  ]
}
```

Secure the endpoint with a `CRON_SECRET`:

```typescript
export default buildConfig({
  jobs: {
    access: {
      run: ({ req }: { req: PayloadRequest }): boolean => {
        if (req.user) return true
        const secret = process.env.CRON_SECRET
        if (!secret) return false
        const authHeader = req.headers.get('authorization')
        return authHeader === `Bearer ${secret}`
      },
    },
  },
})
```

### 4. Local API (programmatic / testing)

```typescript
const results = await payload.jobs.run()                       // default queue
await payload.jobs.run({ queue: 'nightly', limit: 100 })
await payload.jobs.run({ allQueues: true })
await payload.jobs.run({ where: { 'input.message': { equals: 'secret' } } })
const result = await payload.jobs.runByID({ id: myJobID })     // single job
```

### Choosing a method

| Method | Best for |
| --- | --- |
| Bin script `--cron` | Dedicated servers (recommended) |
| `autoRun` | Dedicated servers (simple, in-process) |
| REST endpoint + external cron | Serverless (Vercel, Netlify) |
| Local API | Custom scheduling, tests (`runByID`) |

---

## Schedules

`schedule` enqueues jobs on a cron cadence. **It only queues** — a runner is still required to execute.

`ScheduleConfig`:

```typescript
export type ScheduleConfig = {
  cron: string   // required; supports seconds precision
  queue: string  // required; the queue Jobs are pushed onto
  hooks?: {
    beforeSchedule?: BeforeScheduleFn
    afterSchedule?: AfterScheduleFn
  }
}
```

### Task with a schedule

```typescript
import type { TaskConfig } from 'payload'

export const SendDigestEmail: TaskConfig<'SendDigestEmail'> = {
  slug: 'SendDigestEmail',
  schedule: [
    {
      cron: '0 0 * * *', // every day at midnight
      queue: 'nightly',
    },
  ],
  handler: async () => {
    await sendDigestToAllUsers()
  },
}
```

### Handling schedules

```bash
# Queue scheduled jobs AND run them
pnpm payload jobs:run --cron "*/5 * * * *" --queue myQueue --handle-schedules
# Schedule-only
pnpm payload jobs:handle-schedules --cron "*/5 * * * *" --queue myQueue
```

```typescript
// autoRun also handles schedules unless disabled
jobs: {
  autoRun: [
    { cron: '*/5 * * * *', queue: 'default', disableScheduling: false }, // default
  ],
}
```

```
GET /api/payload-jobs/run?queue=myQueue              # schedule + run
GET /api/payload-jobs/handle-schedules?queue=myQueue # schedule only
```

```typescript
await payload.jobs.handleSchedules() // programmatic
```

### Lifecycle
1. Cron evaluation reads the `payload-jobs-stats` global to find due schedules.
2. `beforeSchedule` hook runs (default prevents duplicate concurrent jobs).
3. Job enqueued with `waitUntil` set to the next scheduled time.
4. `afterSchedule` hook updates `payload-jobs-stats`.

### Customizing scheduling with hooks

```typescript
schedule: [
  {
    cron: '* * * * *',
    queue: 'reports',
    hooks: {
      beforeSchedule: async ({ queueable, req }) => {
        const runnableOrActiveJobsForQueue =
          await countRunnableOrActiveJobsForQueue({
            queue: queueable.scheduleConfig.queue,
            req,
            taskSlug: queueable.taskConfig?.slug,
            onlyScheduled: true,
          })
        return {
          shouldSchedule: runnableOrActiveJobsForQueue < 3,
          input: { text: 'Hi there' },
        }
      },
    },
  },
]
```

### Cron reference

Format: `Second(0-59, optional) Minute(0-59) Hour(0-23) DayOfMonth(1-31) Month(1-12) DayOfWeek(0-7)`

| Pattern | Expression |
| --- | --- |
| Every minute | `* * * * *` |
| Every 5 minutes | `*/5 * * * *` |
| Every hour | `0 * * * *` |
| Daily at midnight | `0 0 * * *` |
| Mondays at 9 AM | `0 9 * * 1` |
| Every 30 seconds | `*/30 * * * * *` |

### Schedule vs. alternatives
- **`schedule`** — recurring tasks (daily/weekly reports).
- **`waitUntil`** — one-time future jobs.
- **Collection hooks** — document-triggered jobs.
- **Manual `queue()`** — user-action-triggered jobs.

---

## Quick-Start Examples

### Welcome email on user create

```typescript
// payload.config.ts
jobs: {
  tasks: [
    {
      slug: 'sendWelcomeEmail',
      retries: 3,
      inputSchema: [
        { name: 'userEmail', type: 'email', required: true },
        { name: 'userName', type: 'text', required: true },
      ],
      handler: async ({ input, req }) => {
        await req.payload.sendEmail({
          to: input.userEmail,
          subject: 'Welcome!',
          text: `Hi ${input.userName}, welcome to our platform!`,
        })
        return { output: { emailSent: true } }
      },
    },
  ],
  autoRun: [{ cron: '*/5 * * * *' }], // run every 5 minutes
}
```

```typescript
// users collection hook
afterChange: [
  async ({ req, doc, operation }) => {
    if (operation === 'create') {
      await req.payload.jobs.queue({
        task: 'sendWelcomeEmail',
        input: { userEmail: doc.email, userName: doc.name },
      })
    }
  },
]
```

### Scheduled daily report

```typescript
{
  slug: 'generateDailyReport',
  schedule: [{ cron: '0 8 * * *', queue: 'reports' }], // 8 AM daily
  handler: async ({ req }) => {
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    const analytics = await req.payload.find({
      collection: 'analytics',
      where: { createdAt: { greater_than_equal: yesterday.toISOString() } },
    })
    const report = await req.payload.create({
      collection: 'reports',
      data: { date: new Date().toISOString(), totalEvents: analytics.totalDocs },
    })
    return { output: { reportId: report.id } }
  },
}
```

```typescript
// runner that processes the 'reports' queue
autoRun: [{ cron: '* * * * *', queue: 'reports', limit: 10 }]
```

---

## Gotchas Checklist

1. **Schedule defined but nothing runs** — you also need a runner (`autoRun`/bin/endpoint) with a **matching queue name**.
2. **Queue name mismatch** — `schedule.queue` must equal `autoRun.queue` / the `--queue` flag exactly.
3. **Duplicates** — running both the `handle-schedules` bin script AND `autoRun` scheduling at once double-queues. Only enable schedule handling on one instance.
4. **`autoRun` on serverless fails** — use the REST endpoint + external cron instead.
5. **`autoRun` runs but nothing happens** — it only runs *queued* jobs; queue something first.
6. **Tasks are not idempotent by default** — retries may re-run handlers; design accordingly.
7. **Local API bypasses access control** — pass `overrideAccess: false` + `req` to enforce it.
8. **HMR in dev disrupts cron** — restart the dev server after changing job config.
9. **Concurrency keys are global** — include the queue name in the key for per-queue isolation.
10. **Future-dated jobs** — a `waitUntil` ahead of now keeps a job from running; inspect the `payload-jobs` collection.
