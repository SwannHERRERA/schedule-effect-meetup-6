import * as Effect from "effect/Effect"
import * as Context from "effect/Context"
import * as Layer from "effect/Layer"
import { createClient, type RedisClientType } from "redis"

export interface RedisService {
  readonly set: (key: string, value: string) => Effect.Effect<void>
  readonly get: (key: string) => Effect.Effect<string | null>
  readonly hset: (key: string, field: string, value: string) => Effect.Effect<void>
  readonly hget: (key: string, field: string) => Effect.Effect<string | null>
  readonly hgetall: (key: string) => Effect.Effect<Record<string, string>>
  readonly keys: (pattern: string) => Effect.Effect<string[]>
  readonly del: (key: string) => Effect.Effect<void>
}

export class Redis extends Context.Tag("Redis")<Redis, RedisService>() {}

export const RedisLive = (url: string = "redis://localhost:6379") =>
  Layer.scoped(
    Redis,
    Effect.gen(function* () {
      const client = createClient({ url }) as RedisClientType
      yield* Effect.promise(() => client.connect())
      yield* Effect.addFinalizer(() => Effect.promise(() => client.quit()))

      const service: RedisService = {
        set: (key, value) => Effect.promise(() => client.set(key, value)).pipe(Effect.asVoid),
        get: (key) => Effect.promise(() => client.get(key)),
        hset: (key, field, value) => Effect.promise(() => client.hSet(key, field, value)).pipe(Effect.asVoid),
        hget: (key, field) => Effect.promise(() => client.hGet(key, field)).pipe(Effect.map((v) => v ?? null)),
        hgetall: (key) => Effect.promise(() => client.hGetAll(key)),
        keys: (pattern) => Effect.promise(() => client.keys(pattern)),
        del: (key) => Effect.promise(() => client.del(key)).pipe(Effect.asVoid),
      }
      return service
    })
  )

export const RedisMock = (store: Map<string, string | Map<string, string>> = new Map()) =>
  Layer.succeed(Redis, {
    set: (key, value) =>
      Effect.sync(() => {
        store.set(key, value)
      }),

    get: (key) =>
      Effect.sync(() => {
        const value = store.get(key)
        return typeof value === "string" ? value : null
      }),

    hset: (key, field, value) =>
      Effect.sync(() => {
        let hash = store.get(key)
        if (!(hash instanceof Map)) {
          hash = new Map<string, string>()
          store.set(key, hash)
        }
        hash.set(field, value)
      }),

    hget: (key, field) =>
      Effect.sync(() => {
        const hash = store.get(key)
        return hash instanceof Map ? hash.get(field) ?? null : null
      }),

    hgetall: (key) =>
      Effect.sync(() => {
        const hash = store.get(key)
        return hash instanceof Map ? Object.fromEntries(hash.entries()) : {}
      }),

    keys: (pattern) =>
      Effect.sync(() => {
        const regex = new RegExp("^" + pattern.replace(/\*/g, ".*") + "$")
        return [...store.keys()].filter((k) => typeof k === "string" && regex.test(k))
      }),

    del: (key) =>
      Effect.sync(() => {
        store.delete(key)
      }),
  })
