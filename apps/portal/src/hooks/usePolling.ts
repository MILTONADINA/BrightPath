/**
 * Reusable hook for polling with retry logic
 * Extracted from SchoolAdminSignup to avoid duplication
 *
 * Usage:
 * const { data, isPolling } = usePolling(
 *   async () => await backendApi.get(`/onboarding/profile-status`),
 *   (data) => data?.tenant_id != null,
 *   { maxRetries: 25, retryDelay: 200 }
 * );
 */

import { useState, useEffect, useCallback } from 'react';

interface PollingOptions {
    maxRetries?: number;
    retryDelay?: number; // in milliseconds
    enabled?: boolean;
}

// The query error is opaque (`unknown`); keep its message when it carries one.
function toPollingError(error: unknown): Error {
    if (error instanceof Error) return error;
    if (typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string') {
        return new Error(error.message);
    }
    return new Error('Polling request failed');
}

interface PollingResult<T> {
    data: T | null;
    isPolling: boolean;
    error: Error | null;
    retryCount: number;
}

export function usePolling<T>(
    queryFn: () => Promise<{ data: T | null; error: unknown }>,
    successCondition: (data: T | null) => boolean,
    options: PollingOptions = {}
): PollingResult<T> {
    const {
        maxRetries = 25,
        retryDelay = 200,
        enabled = true,
    } = options;

    const [data, setData] = useState<T | null>(null);
    const [isPolling, setIsPolling] = useState(false);
    const [error, setError] = useState<Error | null>(null);
    const [retryCount, setRetryCount] = useState(0);

    const poll = useCallback(async () => {
        if (!enabled) return;

        setIsPolling(true);
        setError(null);
        setRetryCount(0);

        let currentRetry = 0;

        while (currentRetry < maxRetries) {
            try {
                const result = await queryFn();

                if (result.error) {
                    setError(toPollingError(result.error));
                    setIsPolling(false);
                    return;
                }

                setData(result.data);

                if (successCondition(result.data)) {
                    setIsPolling(false);
                    return;
                }

                await new Promise((resolve) => setTimeout(resolve, retryDelay));
                currentRetry++;
                setRetryCount(currentRetry);
            } catch (err) {
                setError(err instanceof Error ? err : new Error('Unknown error'));
                setIsPolling(false);
                return;
            }
        }

        // Max retries reached
        setError(new Error(`Polling timeout: condition not met after ${maxRetries} retries`));
        setIsPolling(false);
    }, [queryFn, successCondition, maxRetries, retryDelay, enabled]);

    useEffect(() => {
        if (enabled) {
            void poll(); // poll catches its own errors
        }
    }, [poll, enabled]);

    return { data, isPolling, error, retryCount };
}

/**
 * Simplified version that returns a trigger function
 * instead of auto-polling on mount
 */
export function useManualPolling<T>(
    queryFn: () => Promise<{ data: T | null; error: unknown }>,
    successCondition: (data: T | null) => boolean,
    options: Omit<PollingOptions, 'enabled'> = {}
) {
    const {
        maxRetries = 25,
        retryDelay = 200,
    } = options;

    const [data, setData] = useState<T | null>(null);
    const [isPolling, setIsPolling] = useState(false);
    const [error, setError] = useState<Error | null>(null);
    const [retryCount, setRetryCount] = useState(0);

    const startPolling = useCallback(async () => {
        setIsPolling(true);
        setError(null);
        setRetryCount(0);

        let currentRetry = 0;

        while (currentRetry < maxRetries) {
            try {
                const result = await queryFn();

                if (result.error) {
                    setError(toPollingError(result.error));
                    setIsPolling(false);
                    return { success: false, data: null };
                }

                setData(result.data);

                if (successCondition(result.data)) {
                    setIsPolling(false);
                    return { success: true, data: result.data };
                }

                await new Promise((resolve) => setTimeout(resolve, retryDelay));
                currentRetry++;
                setRetryCount(currentRetry);
            } catch (err) {
                const errorObj = err instanceof Error ? err : new Error('Unknown error');
                setError(errorObj);
                setIsPolling(false);
                return { success: false, data: null };
            }
        }

        // Max retries reached
        const timeoutError = new Error(`Polling timeout: condition not met after ${maxRetries} retries`);
        setError(timeoutError);
        setIsPolling(false);
        return { success: false, data: null };
    }, [queryFn, successCondition, maxRetries, retryDelay]);

    return { data, isPolling, error, retryCount, startPolling };
}
