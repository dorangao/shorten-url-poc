import { createClient, type RedisClientType } from "redis";

const globalForRedis = globalThis as unknown as {
  redisClient?: RedisClientType;
};

export async function getRedisClient() {
  if (!globalForRedis.redisClient) {
    const url = process.env.REDIS_URL;
    globalForRedis.redisClient = createClient({
      url: url && url.length > 0 ? url : undefined,
    });
    globalForRedis.redisClient.on("error", (err) => {
      console.error("Redis Client Error", err);
    });
  }

  if (!globalForRedis.redisClient.isOpen) {
    await globalForRedis.redisClient.connect();
  }

  return globalForRedis.redisClient;
}

