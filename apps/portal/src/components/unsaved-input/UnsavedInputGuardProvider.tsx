import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { UNSAFE_NavigationContext, useLocation, type Navigator } from 'react-router-dom';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import {
  UnsavedInputContext,
  type LeaveAction,
  type UnsavedInputRegistry,
} from './UnsavedInputContext';

interface PendingLeave {
  /** Traversals (back/forward) need the router to receive the follow-up popstate. */
  traversalTarget: number | null;
  run: () => void;
}

/** react-router's BrowserRouter stores the history index in every entry it writes. */
function historyIndex(state: unknown): number | null {
  if (
    typeof state === 'object' &&
    state !== null &&
    'idx' in state &&
    typeof state.idx === 'number'
  ) {
    return state.idx;
  }
  return null;
}

/**
 * Warns before typed input is lost: in-app navigation (links, navigate(), back and
 * forward) and sign-out show a dialog while any registered screen is dirty, and the
 * browser's own prompt covers tab close and reload. Mounted once inside BrowserRouter.
 *
 * In-app navigation is intercepted by wrapping the router's navigator, the object
 * useNavigate() and <Link> call. Back/forward is intercepted by stopping the popstate
 * before the router sees it, restoring the entry, and re-issuing the traversal only on
 * Leave.
 */
export function UnsavedInputGuardProvider({ children }: { children: ReactNode }) {
  const navigation = useContext(UNSAFE_NavigationContext);
  const location = useLocation();
  const { navigator } = navigation;
  const dirtyRef = useRef(new Set<symbol>());
  const generationRef = useRef(0);
  const inputKeysRef = useRef(new Map<symbol, string | undefined>());
  const navigationPermitRef = useRef<{
    available: boolean;
    generation: number;
    forced: boolean;
  } | null>(null);
  const acknowledgedRef = useRef(new Set<number>());
  const bypassTraversalRef = useRef<{ target: number; generation: number; forced: boolean } | null>(
    null
  );
  const traversalTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const formIndexRef = useRef<number | null>(null);
  const [pending, setPending] = useState<PendingLeave | null>(null);

  const clearTraversal = useCallback(() => {
    bypassTraversalRef.current = null;
    if (traversalTimeoutRef.current !== null) clearTimeout(traversalTimeoutRef.current);
    traversalTimeoutRef.current = null;
  }, []);

  const allowTraversal = useCallback(
    (target: number, forced = false) => {
      clearTraversal();
      const source = historyIndex(window.history.state);
      // Such a delta cannot reach an entry. In particular, history.go(0) is a
      // reload, not a traversal, and must not authorize the next native Back.
      if (
        source === null ||
        target === source ||
        Math.abs(target - source) >= window.history.length
      )
        return;
      bypassTraversalRef.current = { target, generation: generationRef.current, forced };
      // A no-op emits no popstate. Expire its consent; a delayed real traversal
      // then fails closed (asks again) rather than leaving an open-ended bypass.
      traversalTimeoutRef.current = setTimeout(clearTraversal, 1000);
    },
    [clearTraversal]
  );

  useEffect(() => clearTraversal, [clearTraversal]);

  useEffect(() => {
    // Dirty membership alone cannot distinguish two edits in the same mounted
    // form. Native input/change capture invalidates consent before async work
    // can resume, including controls whose React dirty flag stays true.
    const authored = () => {
      if (dirtyRef.current.size > 0) generationRef.current += 1;
    };
    window.addEventListener('input', authored, true);
    window.addEventListener('change', authored, true);
    return () => {
      window.removeEventListener('input', authored, true);
      window.removeEventListener('change', authored, true);
    };
  }, []);

  const leaveWith = useCallback(
    (run: () => void, traversalTarget: number | null, isNavigation = true) => {
      const permit = isNavigation ? navigationPermitRef.current : null;
      const authorized =
        permit?.available && (permit.forced || permit.generation === generationRef.current);
      if (dirtyRef.current.size === 0 || authorized) {
        if (permit) permit.available = false;
        if (traversalTarget !== null) allowTraversal(traversalTarget, permit?.forced);
        run();
        return;
      }
      setPending({ traversalTarget, run });
    },
    [allowTraversal]
  );

  const guardedNavigator = useMemo<Navigator>(
    () => ({
      ...navigator,
      push: (to, state, options) => leaveWith(() => navigator.push(to, state, options), null),
      replace: (to, state, options) => leaveWith(() => navigator.replace(to, state, options), null),
      go: (delta) => {
        const source = historyIndex(window.history.state);
        leaveWith(() => navigator.go(delta), source === null ? null : source + delta);
      },
    }),
    [navigator, leaveWith]
  );

  useEffect(() => {
    clearTraversal();
    formIndexRef.current = historyIndex(window.history.state);
  }, [location, clearTraversal]);

  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const targetIndex = historyIndex(event.state);
      const allowedTarget = bypassTraversalRef.current;
      clearTraversal();
      // Consent is for this entry only, never the next arbitrary popstate.
      if (
        allowedTarget !== null &&
        targetIndex === allowedTarget.target &&
        (allowedTarget.forced || allowedTarget.generation === generationRef.current)
      )
        return;
      if (dirtyRef.current.size === 0) return;
      const formIndex = formIndexRef.current;
      // BrowserRouter always writes an index; without one the traversal cannot be undone.
      if (formIndex === null || targetIndex === null || targetIndex === formIndex) return;
      // Stop the router from leaving the screen: this listener runs first (capture phase).
      event.stopImmediatePropagation();
      const delta = targetIndex - formIndex;
      allowTraversal(formIndex, true);
      window.history.go(-delta);
      setPending({ traversalTarget: targetIndex, run: () => navigation.navigator.go(delta) });
    };
    window.addEventListener('popstate', onPopState, { capture: true });
    return () => window.removeEventListener('popstate', onPopState, { capture: true });
  }, [navigation.navigator, allowTraversal, clearTraversal]);

  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (dirtyRef.current.size === 0) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  const runAuthorized = useCallback(
    async (action: LeaveAction, acknowledgeSessionEnd = false, forced = false) => {
      const permit = { available: true, generation: generationRef.current, forced };
      const acknowledged = generationRef.current;
      if (acknowledgeSessionEnd) acknowledgedRef.current.add(acknowledged);
      // Only this synchronous call owns the token. Awaiting an action never opens
      // a global bypass. After await, its owner must explicitly spend the token.
      const withPermit = <T,>(run: () => T): T => {
        const previous = navigationPermitRef.current;
        navigationPermitRef.current = permit;
        try {
          return run();
        } finally {
          navigationPermitRef.current = previous;
        }
      };
      try {
        await withPermit(() => action((navigate) => withPermit(navigate)));
      } finally {
        permit.available = false;
        acknowledgedRef.current.delete(acknowledged);
      }
    },
    []
  );

  const registry = useMemo<UnsavedInputRegistry>(
    () => ({
      setDirty(token, dirty, inputKey) {
        if (dirty) {
          if (!dirtyRef.current.has(token) || inputKeysRef.current.get(token) !== inputKey)
            generationRef.current += 1;
          dirtyRef.current.add(token);
          inputKeysRef.current.set(token, inputKey);
        } else {
          dirtyRef.current.delete(token);
          inputKeysRef.current.delete(token);
        }
      },
      hasUnsavedInput() {
        return dirtyRef.current.size > 0;
      },
      isLeaving() {
        return acknowledgedRef.current.has(generationRef.current);
      },
      guardLeave(action, acknowledgeSessionEnd = false) {
        return new Promise<void>((resolve, reject) => {
          leaveWith(
            () => {
              void runAuthorized(action, acknowledgeSessionEnd).then(resolve, reject);
            },
            null,
            false
          );
        });
      },
      forceLeave(action) {
        clearTraversal();
        setPending(null);
        return runAuthorized(action, true, true);
      },
    }),
    [leaveWith, runAuthorized, clearTraversal]
  );

  const stay = () => setPending(null);

  const leave = () => {
    const next = pending;
    setPending(null);
    if (!next) return;
    // Do not clear registrations: cancelling a preview can leave its edited parent mounted.
    clearTraversal();
    if (next.traversalTarget !== null) allowTraversal(next.traversalTarget);
    next.run();
  };

  return (
    <UnsavedInputContext.Provider value={registry}>
      <UNSAFE_NavigationContext.Provider value={{ ...navigation, navigator: guardedNavigator }}>
        {children}
      </UNSAFE_NavigationContext.Provider>
      <Dialog
        open={pending !== null}
        onClose={stay}
        aria-labelledby="unsaved-input-title"
        aria-describedby="unsaved-input-description"
      >
        <DialogTitle id="unsaved-input-title">Leave this page?</DialogTitle>
        <DialogContent>
          <DialogContentText id="unsaved-input-description">
            Your entries on this page have not been saved. If you leave now, they will be lost.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button color="inherit" sx={{ minHeight: 48, minWidth: 48 }} onClick={leave}>
            Leave and discard
          </Button>
          <Button variant="contained" sx={{ minHeight: 48, minWidth: 48 }} autoFocus onClick={stay}>
            Stay on this page
          </Button>
        </DialogActions>
      </Dialog>
    </UnsavedInputContext.Provider>
  );
}
