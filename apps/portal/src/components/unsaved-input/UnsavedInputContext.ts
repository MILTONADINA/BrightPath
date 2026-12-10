import { createContext } from 'react';

/** One synchronous navigation, optionally invoked after the action's awaited work. */
export type AllowLeaveNavigation = (navigate: () => void) => void;
export type LeaveAction = (allowNavigation: AllowLeaveNavigation) => Promise<void>;

/**
 * Registry of screens that hold unsaved typed input. A screen reports its dirty
 * state through `useUnsavedInputGuard`. `guardLeave` runs `action` once the user
 * confirms the discard warning (or at once when nothing is dirty). Its promise
 * settles only when `action` does; if the user stays, it never settles.
 */
export interface UnsavedInputRegistry {
  setDirty(token: symbol, dirty: boolean, inputKey?: string): void;
  guardLeave(action: LeaveAction, acknowledgeSessionEnd?: boolean): Promise<void>;
  /** Forced session teardown dismisses warnings and cannot be deferred by navigation. */
  forceLeave(action: LeaveAction): Promise<void>;
  /** True while any registered screen still holds unsaved input. */
  hasUnsavedInput(): boolean;
  /** An active session teardown acknowledged all currently dirty registrations. Not a navigation bypass. */
  isLeaving(): boolean;
}

export const UnsavedInputContext = createContext<UnsavedInputRegistry | null>(null);
