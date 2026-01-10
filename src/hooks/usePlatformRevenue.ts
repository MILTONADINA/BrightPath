/**
 * Platform Revenue Dashboard Hooks
 */

import { useQuery } from "@tanstack/react-query";
import {
  fetchMrrData,
  fetchMonthlyRevenue,
  fetchRevenueByPlan,
  fetchRevenueByCountry,
  fetchTopPayingTenants,
  fetchOutstandingInvoices,
  type MrrData,
  type MonthlyRevenueData,
  type RevenueByPlanData,
  type RevenueByCountryData,
  type TopTenantData,
  type OutstandingData,
} from "@/lib/api/platform";

export type {
  MrrData,
  MonthlyRevenueData,
  RevenueByPlanData,
  RevenueByCountryData,
  TopTenantData,
  OutstandingData,
};

/**
 * Hook to fetch MRR data
 */
export function useMrrData() {
  return useQuery({
    queryKey: ["platform-mrr"],
    queryFn: fetchMrrData,
  });
}

/**
 * Hook to fetch monthly revenue
 */
export function useMonthlyRevenue() {
  return useQuery({
    queryKey: ["platform-monthly-revenue"],
    queryFn: fetchMonthlyRevenue,
  });
}

/**
 * Hook to fetch revenue by plan
 */
export function useRevenueByPlan() {
  return useQuery({
    queryKey: ["platform-revenue-by-plan"],
    queryFn: fetchRevenueByPlan,
  });
}

/**
 * Hook to fetch revenue by country
 */
export function useRevenueByCountry() {
  return useQuery({
    queryKey: ["platform-revenue-by-country"],
    queryFn: fetchRevenueByCountry,
  });
}

/**
 * Hook to fetch top paying tenants
 */
export function useTopPayingTenants() {
  return useQuery({
    queryKey: ["platform-top-tenants"],
    queryFn: fetchTopPayingTenants,
  });
}

/**
 * Hook to fetch outstanding invoices
 */
export function useOutstandingInvoices() {
  return useQuery({
    queryKey: ["platform-outstanding-invoices"],
    queryFn: fetchOutstandingInvoices,
  });
}
