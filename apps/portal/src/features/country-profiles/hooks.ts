/**
 * React Query hooks for the country profile screens.
 *
 * Intent rule: one mutation intent is bound to the semantic content of the
 * request. Retrying the same content resends the same intent_id and
 * Idempotency-Key; changing the content, or a confirmed success, starts a new
 * intent. The portal is online-only (LB-18): nothing is queued or replayed.
 */
import { useCallback, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  fetchCountryProfileCatalogue,
  fetchTenantCountryProfile,
  newIntent,
  selectCountryProfile,
  updateLabelSet,
  updateTenantLocalization,
  validateContact,
  validateName,
  type SelectCountryProfileInput,
  type UpdateLabelSetInput,
  type UpdateTenantLocalizationInput,
  type ValidateContactInput,
} from './country-profiles-api';
import type { MutationIntent } from './types';

export const countryProfileKeys = {
  selection: ['country-profiles', 'selection'] as const,
  catalogue: ['country-profiles', 'catalogue'] as const,
};

/** Keeps the same intent for a retry of the same content. */
export function useStableIntent() {
  const ref = useRef<{ digest: string; intent: MutationIntent } | null>(null);
  const intentFor = useCallback((content: unknown): MutationIntent => {
    const digest = JSON.stringify(content);
    if (!ref.current || ref.current.digest !== digest) {
      ref.current = { digest, intent: newIntent() };
    }
    return ref.current.intent;
  }, []);
  const settle = useCallback(() => { ref.current = null; }, []);
  return { intentFor, settle };
}

export function useTenantCountryProfile() {
  const online = useOnlineStatus();
  return useQuery({
    queryKey: countryProfileKeys.selection,
    queryFn: fetchTenantCountryProfile,
    retry: false,
    enabled: online,
    // Online-only feature: no stale-while-offline presentation of profile data.
    networkMode: 'always',
  });
}

export function useCountryProfileCatalogue(enabled = true) {
  return useQuery({
    queryKey: countryProfileKeys.catalogue,
    queryFn: () => fetchCountryProfileCatalogue(null),
    enabled,
    retry: false,
    networkMode: 'always',
  });
}

export function useSelectCountryProfile() {
  const qc = useQueryClient();
  const { intentFor, settle } = useStableIntent();
  return useMutation({
    mutationFn: (input: SelectCountryProfileInput) =>
      selectCountryProfile(input, intentFor({ op: 'select', ...input })),
    onSuccess: (data) => {
      settle();
      qc.setQueryData(countryProfileKeys.selection, data);
    },
    networkMode: 'always',
  });
}

export function useUpdateLabelSet() {
  const qc = useQueryClient();
  const { intentFor, settle } = useStableIntent();
  return useMutation({
    mutationFn: (input: UpdateLabelSetInput) =>
      updateLabelSet(input, intentFor({ op: 'labels', ...input })),
    onSuccess: () => {
      settle();
      void qc.invalidateQueries({ queryKey: countryProfileKeys.selection });
    },
    networkMode: 'always',
  });
}

export function useUpdateTenantLocalization() {
  const qc = useQueryClient();
  const { intentFor, settle } = useStableIntent();
  return useMutation({
    mutationFn: (input: UpdateTenantLocalizationInput) =>
      updateTenantLocalization(input, intentFor({ op: 'localization', ...input })),
    onSuccess: () => {
      settle();
      void qc.invalidateQueries({ queryKey: countryProfileKeys.selection });
    },
    networkMode: 'always',
  });
}

export function useValidateContact() {
  return useMutation({
    mutationFn: (input: ValidateContactInput) => validateContact(input),
    networkMode: 'always',
  });
}

export function useValidateName() {
  return useMutation({
    mutationFn: (value: string) => validateName(value),
    networkMode: 'always',
  });
}
