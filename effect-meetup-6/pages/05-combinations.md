---

# Schedule Combination Methods

Compose schedules to create complex behaviors:

- **Sequential** - Run schedules one after another
- **Parallel** - Combine schedules running together
- **Custom combinations** - Define your own merge logic

---

# Combined Visualization

<img src="/images/combined_fibonacci_linear.png" class="w-3/7 mx-auto mt-6" />

---

# Parallel Composition - Union

Combine schedules running together - continues if **either** wants to continue (uses shorter delay):

```ts
// Union: Weekdays OR Weekends = Every day!
const everyDay = Schedule.cron("0 9 * * 1-5").pipe(  // 9 AM weekdays
  Schedule.union(Schedule.cron("0 10 * * 0,6"))      // 10 AM weekends
)
// Runs at 9 AM Mon-Fri, 10 AM Sat-Sun
```

---

# Parallel Composition - Intersection

Continue only if **both** want to continue (uses longer delay):

```ts
// Intersection: Business hours AND Weekdays only
const businessHoursWeekdays = Schedule.cron("0 9-17 * * *").pipe(
  Schedule.intersect(Schedule.cron("0 * * * 1-5"))
)
// Runs every hour from 9 AM to 5 PM, Monday to Friday only
```

---

<img src="/images/sequential_fibonacci_linear.png" class="w-3/7 mx-auto mt-6" />

---

# Sequential Composition

Run schedules one after another:

```ts
// Fibonacci backoff until delay > 14 seconds, then switch to linear
const smartRetry = Schedule.fibonacci("100 millis").pipe(
  Schedule.andThen(
    Schedule.recurWhile((delay) => delay < "14 seconds")
  ),
  Schedule.andThen(Schedule.linear("15 seconds"))
)
// 100ms, 100ms, 200ms, 300ms, 500ms, 800ms, 1.3s, 2.1s, 3.4s, 5.5s, 8.9s
// Then: 15s, 30s, 45s, 60s, ...
```

---
hide: true
---


# Custom Combinations

Define your own merge logic:

```ts
// Union with custom merge function
const customUnion = Schedule.fixed("1 second").pipe(
  Schedule.unionWith(
    Schedule.exponential("100 millis"),
    (intervals1, intervals2) => intervals1
  )
)
```

```ts
// Intersection with custom merge
const customIntersect = Schedule.fixed("1 second").pipe(
  Schedule.intersectWith(
    Schedule.recurs(5),
    (intervals1, intervals2) => intervals1
  )
)
```

```ts
// Both inputs and outputs preserved
const bothInOut = Schedule.fixed("1s").pipe(
  Schedule.bothInOut(Schedule.recurs(5))
)
// Input: [In1, In2], Output: [Out1, Out2]
```

---

# Effect-Smol: Combination Changes

## Renamed Methods

| Original | Effect-Smol |
|----------|-------------|
| `union` | `either` |
| `intersect` | `both` |
| `zipLeft` | `bothLeft` |
| `zipRight` | `bothRight` |
| `zipWith` | `bothWith` |
| `andThenEither` | `andThenResult` |
| `unionWith` | `eitherWith` |

## Removed Methods

- `intersectWith` → Use `bothWith`
- `bothInOut` → Use `both` with `map`
