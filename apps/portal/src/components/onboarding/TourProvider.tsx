/**
 * TourProvider — React context that manages in-app onboarding tour state.
 *
 * - Tracks completed tours per user in localStorage
 * - Auto-starts the relevant tour when the user lands on a matching route
 * - Exposes methods: startTour, nextStep, prevStep, skipTour, completeTour, resetTours
 */
/* eslint-disable react-refresh/only-export-components -- TourProvider component and useTour hook are intentionally co-located (provider/consumer pair). */
import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { allTours, TourDefinition } from "@/tours";
import { TourOverlay } from "./TourOverlay";
import { TourStepPopover } from "./TourStep";

// ---------------------------------------------------------------------------
// LocalStorage helpers
// ---------------------------------------------------------------------------

const STORAGE_PREFIX = "brightpath_tours_";

function getCompletedTours(userId: string): Set<string> {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${userId}`);
    if (!raw) return new Set();
    return new Set(JSON.parse(raw) as string[]);
  } catch {
    return new Set();
  }
}

function persistCompletedTours(userId: string, completed: Set<string>) {
  localStorage.setItem(
    `${STORAGE_PREFIX}${userId}`,
    JSON.stringify(Array.from(completed)),
  );
}

// ---------------------------------------------------------------------------
// Context types
// ---------------------------------------------------------------------------

interface TourContextValue {
  /** Manually start a tour by its id. */
  startTour: (tourId: string) => void;
  /** Advance to the next step. */
  nextStep: () => void;
  /** Go back to the previous step. */
  prevStep: () => void;
  /** Skip / dismiss the current tour without marking complete. */
  skipTour: () => void;
  /** Mark the current tour as completed and close it. */
  completeTour: () => void;
  /** Clear all completed-tour state (for the "Reset Tours" settings button). */
  resetTours: () => void;
  /** Whether a tour is currently active. */
  isActive: boolean;
  /** The currently active tour definition, if any. */
  activeTour: TourDefinition | null;
  /** Current step index within the active tour. */
  currentStepIndex: number;
}

const TourContext = createContext<TourContextValue | null>(null);

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

export function TourProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();

  const userId = user?.id ?? "";

  const [completedTourIds, setCompletedTourIds] = useState<Set<string>>(
    () => (userId ? getCompletedTours(userId) : new Set()),
  );
  const [activeTour, setActiveTour] = useState<TourDefinition | null>(null);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);

  // Re-hydrate completed tours when user changes
  useEffect(() => {
    if (userId) {
      setCompletedTourIds(getCompletedTours(userId));
    }
  }, [userId]);

  // ------- Auto-start logic --------------------------------------------------
  useEffect(() => {
    // Don't auto-start if a tour is already running or no user is logged in
    if (activeTour || !userId) return;

    const pathname = location.pathname;
    const match = allTours.find(
      (t) => pathname.startsWith(t.route) && !completedTourIds.has(t.id),
    );

    if (match) {
      // Small delay so the page has time to render target elements
      const timer = setTimeout(() => {
        setActiveTour(match);
        setCurrentStepIndex(0);
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [location.pathname, activeTour, userId, completedTourIds]);

  // ------- Actions -----------------------------------------------------------

  const markComplete = useCallback(
    (tourId: string) => {
      if (!userId) return;
      setCompletedTourIds((prev) => {
        const next = new Set(prev);
        next.add(tourId);
        persistCompletedTours(userId, next);
        return next;
      });
    },
    [userId],
  );

  const closeTour = useCallback(() => {
    setActiveTour(null);
    setCurrentStepIndex(0);
  }, []);

  const startTour = useCallback(
    (tourId: string) => {
      const tour = allTours.find((t) => t.id === tourId);
      if (!tour) return;
      // Remove from completed so it re-shows
      if (userId) {
        setCompletedTourIds((prev) => {
          const next = new Set(prev);
          next.delete(tourId);
          persistCompletedTours(userId, next);
          return next;
        });
      }
      setActiveTour(tour);
      setCurrentStepIndex(0);
    },
    [userId],
  );

  const nextStep = useCallback(() => {
    if (!activeTour) return;
    if (currentStepIndex < activeTour.steps.length - 1) {
      setCurrentStepIndex((i) => i + 1);
    } else {
      // Last step — mark complete
      markComplete(activeTour.id);
      closeTour();
    }
  }, [activeTour, currentStepIndex, markComplete, closeTour]);

  const prevStep = useCallback(() => {
    setCurrentStepIndex((i) => Math.max(0, i - 1));
  }, []);

  const skipTour = useCallback(() => {
    if (activeTour) {
      markComplete(activeTour.id);
    }
    closeTour();
  }, [activeTour, markComplete, closeTour]);

  const completeTour = useCallback(() => {
    if (activeTour) {
      markComplete(activeTour.id);
    }
    closeTour();
  }, [activeTour, markComplete, closeTour]);

  const resetTours = useCallback(() => {
    if (!userId) return;
    setCompletedTourIds(new Set());
    localStorage.removeItem(`${STORAGE_PREFIX}${userId}`);
  }, [userId]);

  // ------- Context value -----------------------------------------------------

  const value = useMemo<TourContextValue>(
    () => ({
      startTour,
      nextStep,
      prevStep,
      skipTour,
      completeTour,
      resetTours,
      isActive: activeTour !== null,
      activeTour,
      currentStepIndex,
    }),
    [
      startTour,
      nextStep,
      prevStep,
      skipTour,
      completeTour,
      resetTours,
      activeTour,
      currentStepIndex,
    ],
  );

  const step = activeTour?.steps[currentStepIndex] ?? null;

  return (
    <TourContext.Provider value={value}>
      {children}

      {/* Overlay + popover rendered here so they sit above the app tree */}
      <TourOverlay
        visible={activeTour !== null}
        targetSelector={step?.target}
        onClickOverlay={skipTour}
      />
      {activeTour && step && (
        <TourStepPopover
          visible
          target={step.target}
          title={step.title}
          description={step.description}
          placement={step.placement}
          stepIndex={currentStepIndex}
          totalSteps={activeTour.steps.length}
          onNext={nextStep}
          onPrev={prevStep}
          onSkip={skipTour}
          isFirst={currentStepIndex === 0}
          isLast={currentStepIndex === activeTour.steps.length - 1}
        />
      )}
    </TourContext.Provider>
  );
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useTour() {
  const ctx = useContext(TourContext);
  if (!ctx) {
    throw new Error("useTour must be used within a TourProvider");
  }
  return ctx;
}
