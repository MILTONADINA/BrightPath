/**
 * Swipe Gesture Hook
 * Provides swipe detection for mobile interactions
 *
 * Usage:
 * const { onSwipeLeft, onSwipeRight } = useSwipeGesture({
 *   onSwipeLeft: () => prodConsole.log('Swiped left'),
 *   onSwipeRight: () => prodConsole.log('Swiped right'),
 * });
 *
 * <div {...onSwipeLeft} {...onSwipeRight}>Swipe me</div>
 */

import { useCallback, useRef } from "react";

interface SwipeGestureOptions {
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  onSwipeUp?: () => void;
  onSwipeDown?: () => void;
  threshold?: number; // Minimum distance in pixels to trigger swipe (default: 50)
  velocityThreshold?: number; // Minimum velocity to trigger swipe (default: 0.3)
}

interface TouchData {
  startX: number;
  startY: number;
  startTime: number;
}

export function useSwipeGesture({
  onSwipeLeft,
  onSwipeRight,
  onSwipeUp,
  onSwipeDown,
  threshold = 50,
  velocityThreshold = 0.3,
}: SwipeGestureOptions) {
  const touchDataRef = useRef<TouchData | null>(null);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    const touch = e.touches[0];
    touchDataRef.current = {
      startX: touch.clientX,
      startY: touch.clientY,
      startTime: Date.now(),
    };
  }, []);

  const handleTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      if (!touchDataRef.current) return;

      const touch = e.changedTouches[0];
      const deltaX = touch.clientX - touchDataRef.current.startX;
      const deltaY = touch.clientY - touchDataRef.current.startY;
      const deltaTime = Date.now() - touchDataRef.current.startTime;
      const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
      const velocity = distance / deltaTime;

      // Check if swipe meets threshold requirements
      if (distance < threshold || velocity < velocityThreshold) {
        touchDataRef.current = null;
        return;
      }

      // Determine swipe direction
      const absX = Math.abs(deltaX);
      const absY = Math.abs(deltaY);

      if (absX > absY) {
        // Horizontal swipe
        if (deltaX > 0 && onSwipeRight) {
          onSwipeRight();
        } else if (deltaX < 0 && onSwipeLeft) {
          onSwipeLeft();
        }
      } else {
        // Vertical swipe
        if (deltaY > 0 && onSwipeDown) {
          onSwipeDown();
        } else if (deltaY < 0 && onSwipeUp) {
          onSwipeUp();
        }
      }

      touchDataRef.current = null;
    },
    [onSwipeLeft, onSwipeRight, onSwipeUp, onSwipeDown, threshold, velocityThreshold]
  );

  return {
    onTouchStart: handleTouchStart,
    onTouchEnd: handleTouchEnd,
  };
}

/**
 * Swipe to Delete Hook
 * Common pattern for swipe-to-delete functionality
 */
export function useSwipeToDelete(onDelete: () => void) {
  return useSwipeGesture({
    onSwipeLeft: onDelete,
    threshold: 100, // Require longer swipe for delete action
  });
}

