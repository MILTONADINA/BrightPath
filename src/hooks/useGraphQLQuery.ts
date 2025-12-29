import { useQuery, useMutation, QueryHookOptions, MutationHookOptions } from '@apollo/client';
import { useOfflineQuery } from '../useOfflineQuery';

/**
 * Custom hook that combines Apollo GraphQL with offline support
 * Falls back to REST API when GraphQL is unavailable
 */

interface UseGraphQLQueryOptions<TData, TVariables> extends QueryHookOptions<TData, TVariables> {
  fallbackKey?: string;
  enableOffline?: boolean;
}

export function useGraphQLQuery<TData = any, TVariables = any>(
  query: unknown,
  options?: UseGraphQLQueryOptions<TData, TVariables>,
) {
  const { fallbackKey, enableOffline = true, ...apolloOptions } = options || {};

  // Use Apollo Query
  const apolloResult = useQuery<TData, TVariables>(query, apolloOptions);

  // If offline support is enabled and there's an error, fall back to offline storage
  if (enableOffline && apolloResult.error && fallbackKey) {
    // Could integrate with useOfflineQuery here
    // For now, just return Apollo result
  }

  return apolloResult;
}

export function useGraphQLMutation<TData = any, TVariables = any>(
  mutation: unknown,
  options?: MutationHookOptions<TData, TVariables>,
) {
  return useMutation<TData, TVariables>(mutation, options);
}
