/**
 * React Query Hooks for Payment Analytics
 * Uses lib/api/financial.ts abstraction
 */

import { useQuery } from '@tanstack/react-query';
import * as financialApi from '@/lib/api/financial';

export function usePaymentAnalytics(startDate?: string, endDate?: string) {
    return useQuery({
        queryKey: ['payment-analytics', startDate, endDate],
        queryFn: () => financialApi.getPaymentAnalytics(startDate, endDate),
    });
}

export function useRevenueByMonth(year?: number) {
    return useQuery({
        queryKey: ['revenue-by-month', year],
        queryFn: () => financialApi.getRevenueByMonth(year || new Date().getFullYear()),
    });
}

export function useOutstandingBalances() {
    return useQuery({
        queryKey: ['outstanding-balances'],
        queryFn: financialApi.getOutstandingBalances,
    });
}

export function usePaymentMethodBreakdown(startDate?: string, endDate?: string) {
    return useQuery({
        queryKey: ['payment-methods', startDate, endDate],
        queryFn: () => financialApi.getPaymentMethodBreakdown(startDate, endDate),
    });
}

export function useCollectionRateTrends(months = 12) {
    return useQuery({
        queryKey: ['collection-trends', months],
        queryFn: () => financialApi.getCollectionRateTrends(months),
    });
}
