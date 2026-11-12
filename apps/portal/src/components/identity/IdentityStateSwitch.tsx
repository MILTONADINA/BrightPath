/** Renders the one state a feature-21 view is in (FR-007). */
import type { ReactNode } from "react";
import type { IdentityViewState } from "./identity-state";
import {
  IdentityConflict,
  IdentityDenied,
  IdentityEmpty,
  IdentityError,
  IdentityLoading,
  IdentityOffline,
  IdentityUnavailable,
} from "./IdentityStates";

interface IdentityStateSwitchProps<T> {
  state: IdentityViewState<T>;
  emptyMessage: string;
  onRetry?: () => void;
  onReload?: () => void;
  children: (data: T) => ReactNode;
}

export function IdentityStateSwitch<T>({
  state,
  emptyMessage,
  onRetry,
  onReload,
  children,
}: IdentityStateSwitchProps<T>) {
  switch (state.kind) {
    case "loading":
      return <IdentityLoading />;
    case "offline":
      return <IdentityOffline />;
    case "denied":
      return <IdentityDenied />;
    case "unavailable":
      return <IdentityUnavailable onRetry={onRetry} />;
    case "error":
      return <IdentityError requestId={state.requestId} onRetry={onRetry} />;
    case "conflict":
      return <IdentityConflict onReload={onReload ?? onRetry} />;
    case "empty":
      return <IdentityEmpty message={emptyMessage} />;
    case "ready":
      return <>{children(state.data)}</>;
  }
}
