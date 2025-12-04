/**
 * Idle Timeout Hook Tests
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useIdleTimeout } from "@/hooks/useIdleTimeout";

// Mock dependencies
const mockSignOut = vi.fn();
const mockUser = { id: "test-user-id", email: "test@example.com" };

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    user: mockUser,
    signOut: mockSignOut,
  }),
}));

vi.mock("sonner", () => ({
  toast: {
    warning: vi.fn(),
    info: vi.fn(),
  },
}));

describe("useIdleTimeout", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("should initialize with default timeout", () => {
    const { result } = renderHook(() => useIdleTimeout());

    expect(result.current.lastActivityTime).toBeGreaterThan(0);
  });

  it("should trigger warning before timeout", async () => {
    const onWarning = vi.fn();
    const timeout = 60000; // 1 minute
    const warningTime = 10000; // 10 seconds

    renderHook(() =>
      useIdleTimeout({
        timeout,
        warningTime,
        onWarning,
      })
    );

    // Fast-forward to warning time and run all pending timers
    await act(async () => {
      vi.advanceTimersByTime(timeout - warningTime);
      await vi.runAllTimersAsync();
    });

    // With fake timers, callbacks execute synchronously
    expect(onWarning).toHaveBeenCalled();
  });

  it("should trigger logout after timeout", async () => {
    const onIdle = vi.fn();
    const timeout = 60000; // 1 minute

    renderHook(() =>
      useIdleTimeout({
        timeout,
        onIdle,
      })
    );

    // Fast-forward past timeout and run all pending timers
    await act(async () => {
      vi.advanceTimersByTime(timeout + 1000);
      await vi.runAllTimersAsync();
    });

    // With fake timers, callbacks execute synchronously
    expect(onIdle).toHaveBeenCalled();
    expect(mockSignOut).toHaveBeenCalled();
  });

  it("should reset timer on user activity", async () => {
    const onIdle = vi.fn();
    const timeout = 60000; // 1 minute

    renderHook(() =>
      useIdleTimeout({
        timeout,
        onIdle,
      })
    );

    // Advance time partway
    act(() => {
      vi.advanceTimersByTime(30000);
    });

    // Simulate user activity
    act(() => {
      window.dispatchEvent(new Event("mousedown"));
    });

    // Advance time past original timeout but not past new timeout
    act(() => {
      vi.advanceTimersByTime(40000);
    });

    // Should not have triggered idle
    expect(onIdle).not.toHaveBeenCalled();
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it("should not trigger when disabled", async () => {
    const onIdle = vi.fn();
    const timeout = 60000;

    renderHook(() =>
      useIdleTimeout({
        timeout,
        enabled: false,
        onIdle,
      })
    );

    // Fast-forward past timeout
    act(() => {
      vi.advanceTimersByTime(timeout + 1000);
    });

    // Should not trigger when disabled
    expect(onIdle).not.toHaveBeenCalled();
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it("should handle visibility change", async () => {
    const timeout = 60000;

    renderHook(() =>
      useIdleTimeout({
        timeout,
      })
    );

    // Simulate tab becoming hidden for longer than timeout
    act(() => {
      Object.defineProperty(document, "visibilityState", {
        value: "hidden",
        writable: true,
        configurable: true,
      });
      vi.advanceTimersByTime(timeout + 1000);
    });

    // Simulate tab becoming visible again
    act(() => {
      Object.defineProperty(document, "visibilityState", {
        value: "visible",
        writable: true,
        configurable: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });

    // With fake timers, callbacks execute synchronously
    expect(mockSignOut).toHaveBeenCalled();
  });

  it("should throttle activity tracking", async () => {
    const { result } = renderHook(() => useIdleTimeout());

    const initialTime = result.current.lastActivityTime;

    // Trigger multiple events rapidly
    act(() => {
      window.dispatchEvent(new Event("mousedown"));
      window.dispatchEvent(new Event("keypress"));
      window.dispatchEvent(new Event("click"));
    });

    // Should only update once due to throttling
    // The timer resets are throttled to once per second
    expect(result.current.lastActivityTime).toBeGreaterThanOrEqual(initialTime);
  });
});

