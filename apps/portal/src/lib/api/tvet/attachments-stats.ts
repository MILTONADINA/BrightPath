/**
 * Tvet API — Dashboard statistics (split from attachments.ts for the file cap;
 * re-exported there so existing imports keep working).
 */

import { backendApi } from '../backendApi';
import type {
  CompetencyPassRates,
  TVETHODStats,
  TVETLiaisonStats,
  TVETPrincipalStats,
  TVETWorkshopStats,
  TvetStats,
} from './types-and-units';

// ============================================================================
// DASHBOARD STATS
// ============================================================================

/**
 * Fetch general TVET statistics.
 */
export async function fetchTvetStats(): Promise<TvetStats> {
  const { data } = await backendApi.get<TvetStats>('/tvet/stats');
  return data;
}

/**
 * Fetch TVET Principal dashboard stats.
 */
export async function fetchTVETPrincipalStats(): Promise<TVETPrincipalStats> {
  const { data } = await backendApi.get<TVETPrincipalStats>(
    '/tvet/stats/principal'
  );
  return data;
}

/**
 * Fetch TVET Liaison dashboard stats.
 */
export async function fetchTVETLiaisonStats(): Promise<TVETLiaisonStats> {
  const { data } = await backendApi.get<TVETLiaisonStats>('/tvet/stats/liaison');
  return data;
}

/**
 * Fetch TVET HOD dashboard stats.
 */
export async function fetchTVETHODStats(): Promise<TVETHODStats> {
  const { data } = await backendApi.get<TVETHODStats>('/tvet/stats/hod');
  return data;
}

/**
 * Fetch TVET Workshop dashboard stats.
 */
export async function fetchTVETWorkshopStats(): Promise<TVETWorkshopStats> {
  const { data } = await backendApi.get<TVETWorkshopStats>(
    '/tvet/stats/workshop'
  );
  return data;
}

/**
 * Fetch competency pass rates by unit.
 */
export async function fetchCompetencyPassRates(): Promise<CompetencyPassRates> {
  const { data } = await backendApi.get<CompetencyPassRates>(
    '/tvet/stats/pass-rates'
  );
  return data;
}
