/**
 * Redis Caching Service
 * 
 * Provides caching for:
 * - Session data
 * - Query results
 * - Rate limiting
 * - Frequently accessed data
 */

import Redis from 'ioredis';
import { prodConsole } from "@/lib/production-logger";

const redis = new Redis({
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD,
    retryStrategy(times) {
        const delay = Math.min(times * 50, 2000);
        return delay;
    },
});

redis.on('connect', () => {
    // Redis connected successfully
});

redis.on('error', (error) => {
    prodConsole.error('Redis error:', error);
});

export class CacheService {
    /**
     * Set cache with expiry
     */
    async set(key: string, value: unknown, ttlSeconds: number = 3600): Promise<void> {
        const serialized = JSON.stringify(value);
        await redis.setex(key, ttlSeconds, serialized);
    }

    /**
     * Get from cache
     */
    async get<T>(key: string): Promise<T | null> {
        const data = await redis.get(key);
        if (!data) return null;

        try {
            return JSON.parse(data) as T;
        } catch {
            return data as T;
        }
    }

    /**
     * Delete from cache
     */
    async delete(key: string): Promise<void> {
        await redis.del(key);
    }

    /**
     * Check if key exists
     */
    async exists(key: string): Promise<boolean> {
        const result = await redis.exists(key);
        return result === 1;
    }

    /**
     * Clear all keys matching pattern
     */
    async clearPattern(pattern: string): Promise<void> {
        const keys = await redis.keys(pattern);
        if (keys.length > 0) {
            await redis.del(...keys);
        }
    }

    /**
     * Increment counter (for rate limiting)
     */
    async increment(key: string, ttlSeconds?: number): Promise<number> {
        const count = await redis.incr(key);

        if (ttlSeconds && count === 1) {
            await redis.expire(key, ttlSeconds);
        }

        return count;
    }

    /**
     * Cache query result with auto-invalidation
     */
    async cacheQuery<T>(
        key: string,
        queryFn: () => Promise<T>,
        ttlSeconds: number = 300
    ): Promise<T> {
        // Try to get from cache
        const cached = await this.get<T>(key);
        if (cached !== null) {
            return cached;
        }

        // Execute query
        const result = await queryFn();

        // Cache result
        await this.set(key, result, ttlSeconds);

        return result;
    }

    /**
     * Invalidate cache for specific entity
     */
    async invalidate(entity: string, id?: string): Promise<void> {
        if (id) {
            await this.clearPattern(`${entity}:${id}:*`);
        } else {
            await this.clearPattern(`${entity}:*`);
        }
    }
}

// Export singleton
export const cache = new CacheService();

// ============================================
// Specific Cache Helpers
// ============================================

export class StudentCache {
    /**
     * Cache student data
     */
    static async get(studentId: string) {
        return cache.get(`student:${studentId}`);
    }

    static async set(studentId: string, data: unknown) {
        await cache.set(`student:${studentId}`, data, 600); // 10 minutes
    }

    static async invalidate(studentId: string) {
        await cache.delete(`student:${studentId}`);
        await cache.clearPattern(`student:${studentId}:*`);
    }
}

export class OrganizationCache {
    /**
     * Cache organization settings
     * NOTE: This is a server-side cache; fetching org settings should go through
     * the backend API or be injected. The previous supabase.from() call was invalid
     * in this context (ioredis server module).
     */
    static async getSettings(orgId: string) {
        return cache.cacheQuery(
            `org:${orgId}:settings`,
            async () => {
                // TODO: Create backend endpoint GET /organization/:orgId/settings
                // For now, return null as this is server-side code
                return null;
            },
            3600 // 1 hour
        );
    }

    static async invalidate(orgId: string) {
        await cache.clearPattern(`org:${orgId}:*`);
    }
}

export class SessionCache {
    /**
     * Store session data
     */
    static async set(sessionId: string, data: unknown) {
        await cache.set(`session:${sessionId}`, data, 86400); // 24 hours
    }

    static async get(sessionId: string) {
        return cache.get(`session:${sessionId}`);
    }

    static async delete(sessionId: string) {
        await cache.delete(`session:${sessionId}`);
    }

    static async extend(sessionId: string) {
        const ttl = await redis.ttl(`session:${sessionId}`);
        if (ttl > 0) {
            await redis.expire(`session:${sessionId}`, 86400); // Reset to 24 hours
        }
    }
}

export class RateLimiter {
    /**
     * Check rate limit
     */
    static async checkLimit(
        identifier: string,
        maxRequests: number,
        windowSeconds: number
    ): Promise<{ allowed: boolean; remaining: number }> {
        const key = `ratelimit:${identifier}`;
        const count = await cache.increment(key, windowSeconds);

        return {
            allowed: count <= maxRequests,
            remaining: Math.max(0, maxRequests - count),
        };
    }

    /**
     * Reset rate limit
     */
    static async reset(identifier: string) {
        await cache.delete(`ratelimit:${identifier}`);
    }
}

// Export Redis client for advanced usage
export { redis };

// Redis caching service initialized
