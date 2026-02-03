import * as Effect from "effect/Effect";
import * as Schedule from "effect/Schedule";
// import * as Array from "effect/Array";
import * as Console from "effect/Console";
import * as Chunk from "effect/Chunk";

const fetchApi = (url: string) => Effect.gen(function* () {
  yield* Console.log("fetching", url);
  yield* Effect.sleep(200);
  return yield* Effect.succeed(300);
});

const program = Effect.gen(function* () {
  const fib = Schedule.recurs(3);
  const x = yield* Effect.repeat(fetchApi("https://example.com"), fib);
  // const x = yield* Schedule.run(fib, Date.now(), ["https://example.com", "https://examples.com/2"]);
  // const result = Chunk.toArray(x);
  console.log(x);
});

Effect.runPromise(program);


