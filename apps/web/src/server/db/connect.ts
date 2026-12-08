import "server-only";
import mongoose from "mongoose";
import { getEnv } from "@/server/config/env";

/**
 * Serverless-safe Mongoose connection.
 *
 * On Vercel every request may land on a cold or recycled lambda, and each one
 * that opens its own connection burns an Atlas connection slot that nothing
 * closes. The promise (not just the connection) is cached on globalThis so
 * that concurrent requests inside one warm instance await a single in-flight
 * connect rather than racing to open several — caching only the resolved
 * connection would still let the first N concurrent requests each start one.
 *
 * `bufferCommands: false` makes a query issued before the connection is ready
 * fail immediately instead of queuing until Mongoose's buffer timeout, which
 * in a lambda means a request that hangs to the platform timeout with no
 * useful error.
 */
interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var __mongoose: MongooseCache | undefined;
}

const cache: MongooseCache = globalThis.__mongoose ?? { conn: null, promise: null };
globalThis.__mongoose = cache;

/** mongoose.connection.readyState: 0 disconnected, 1 connected, 2 connecting, 3 disconnecting. */
const CONNECTED = 1;
const CONNECTING = 2;

/**
 * Forgets the cached connection so the next call opens a fresh one. Used when
 * the cached connection has gone stale — typically a socket the platform or
 * Atlas closed while the lambda was frozen — which would otherwise keep
 * failing every request until the instance is recycled.
 */
export async function resetDatabaseConnection(): Promise<void> {
  cache.conn = null;
  cache.promise = null;
  await mongoose.disconnect().catch(() => undefined);
}

export async function connectToDatabase(): Promise<typeof mongoose> {
  if (cache.conn) {
    if (mongoose.connection.readyState === CONNECTED) return cache.conn;

    // The driver is reconnecting by itself: give it a few seconds before
    // deciding the connection is dead.
    if (mongoose.connection.readyState === CONNECTING) {
      for (let waited = 0; waited < 5000 && mongoose.connection.readyState === CONNECTING; waited += 250) {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      if (mongoose.connection.readyState === CONNECTED) return cache.conn;
    }

    // Cached, but not actually connected any more: start over.
    await resetDatabaseConnection();
  }

  if (!cache.promise) {
    const env = getEnv();
    mongoose.set("strictQuery", true);

    cache.promise = mongoose
      .connect(env.MONGODB_URI, {
        dbName: env.MONGODB_DB,
        bufferCommands: false,
        // Fail fast on a bad URI or an IP that isn't allow-listed in Atlas
        // rather than sitting at the default 30s, which on Vercel just
        // becomes an opaque function timeout.
        serverSelectionTimeoutMS: 4_000,
        connectTimeoutMS: 4_000,
        // Every serverless instance opens its own pool, and Atlas allows only
        // a few hundred connections in total on the free/shared tiers, so a
        // small pool per instance keeps a traffic burst from exhausting it.
        maxPoolSize: 5,
        // Close idle sockets ourselves before the platform or Atlas silently
        // drops them (a dropped socket is what a frozen lambda wakes up to),
        // and don't let a half-dead socket hang a query for minutes.
        maxIdleTimeMS: 30_000,
        socketTimeoutMS: 20_000,
      })
      .catch((err) => {
        // Clear the cached promise so the next request retries instead of
        // permanently re-awaiting a rejected connect for the life of the
        // lambda instance.
        cache.promise = null;
        throw err;
      });
  }

  cache.conn = await cache.promise;
  return cache.conn;
}
