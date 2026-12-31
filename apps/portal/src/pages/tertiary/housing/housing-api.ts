import { useCallback, useEffect, useState } from 'react';
import { backendApi } from '@/lib/backend-api';
import { getErrorMessage } from '@/lib/error-utils';

export type Choice = { id: string; label: string };
export type Learner = Choice & { school_id: string };
export type Options = {
  schools: Choice[];
  learners: Learner[];
  can_draft: boolean;
  can_approve: boolean;
};
export type Hostel = {
  id: string;
  organization_id: string;
  hostel_name: string;
  is_active: boolean;
  total_rooms: number;
  total_capacity: number;
  awaiting_approval?: boolean;
  version?: number;
};
export type Room = { id: string; room_number: string; capacity: number; is_available: boolean };
export type Stay = {
  id: string;
  status: string;
  bed_number: string | null;
  learner_name?: string;
  hostel_name?: string;
  room_number?: string;
  stay_starts_on?: string;
  stay_ends_on?: string;
  awaiting_approval?: boolean;
  version?: number;
};

export type Change = { id: string; hostel_name: string; summary: string; version: number };

export const CHANGES = '/tertiary/hostel-changes';
export const HOSTELS = '/tertiary/hostels';
export const STAYS = '/tertiary/hostel-allocations';
export const OPTIONS = '/tertiary/accommodation-options';

export const today = () => new Date().toLocaleDateString('en-CA');

/** One read, re-run by `reload`; nothing is kept outside the screen. */
export function useRead<T>(url: string | null) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!url) return;
    let live = true;
    void backendApi
      .get<T>(url)
      .then((response) => {
        if (!live) return;
        setData(response.data);
        setError('');
      })
      .catch((failure: unknown) => {
        if (live) setError(getErrorMessage(failure));
      });
    return () => {
      live = false;
    };
  }, [url, turn]);
  return { data, error, reload: useCallback(() => setTurn((n) => n + 1), []) };
}

/** One write at a time; the server's refusal is shown as it says it. */
export function useAct(done: () => void) {
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState('');
  const act = async (path: string, body: object = {}) => {
    setBusy(true);
    setRefusal('');
    try {
      await backendApi.post(path, body);
      done();
      return true;
    } catch (failure) {
      setRefusal(getErrorMessage(failure));
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { act, busy, refusal };
}
