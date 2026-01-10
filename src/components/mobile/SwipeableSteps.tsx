import { useState, useRef, useCallback, useEffect, TouchEvent, KeyboardEvent, ReactNode } from 'react';
import { cn } from '@/lib/utils';

// Constants
const MIN_SWIPE_DISTANCE = 50;
const MAX_SWIPE_OFFSET_RATIO = 0.3;
const TRANSITION_DURATION_MS = 300;

interface SwipeableStepsProps {
    steps: ReactNode[];
    stepIds: string[]; // Required for stable keys
    currentStep: number;
    onStepChange: (step: number) => void;
    className?: string;
}

export function SwipeableSteps({ 
    steps, 
    stepIds,
    currentStep, 
    onStepChange, 
    className 
}: SwipeableStepsProps) {
    const [touchStart, setTouchStart] = useState(0);
    const [touchEnd, setTouchEnd] = useState(0);
    const [swiping, setSwiping] = useState(false);
    const [swipeOffset, setSwipeOffset] = useState(0);
    const containerRef = useRef<HTMLDivElement>(null);

    // Keyboard navigation
    useEffect(() => {
        const handleKeyDown = (e: globalThis.KeyboardEvent) => {
            if (e.key === 'ArrowLeft' && currentStep > 0) {
                e.preventDefault();
                onStepChange(currentStep - 1);
            } else if (e.key === 'ArrowRight' && currentStep < steps.length - 1) {
                e.preventDefault();
                onStepChange(currentStep + 1);
            }
        };

        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [currentStep, steps.length, onStepChange]);

    const handleTouchStart = useCallback((e: TouchEvent) => {
        setTouchEnd(0);
        setTouchStart(e.targetTouches[0].clientX);
        setSwiping(true);
    }, []);

    const handleTouchMove = useCallback((e: TouchEvent) => {
        if (!swiping) return;

        const currentTouch = e.targetTouches[0].clientX;
        const diff = currentTouch - touchStart;

        // Limit swipe offset to prevent over-swiping
        const maxOffset = containerRef.current?.offsetWidth || 0;
        const limitedOffset = Math.max(
            -maxOffset * MAX_SWIPE_OFFSET_RATIO, 
            Math.min(maxOffset * MAX_SWIPE_OFFSET_RATIO, diff)
        );

        setSwipeOffset(limitedOffset);
        setTouchEnd(currentTouch);
    }, [swiping, touchStart]);

    const handleTouchEnd = useCallback(() => {
        if (!swiping) return;

        const distance = touchStart - touchEnd;
        const isLeftSwipe = distance > MIN_SWIPE_DISTANCE;
        const isRightSwipe = distance < -MIN_SWIPE_DISTANCE;

        if (isLeftSwipe && currentStep < steps.length - 1) {
            // Swipe left - next step
            onStepChange(currentStep + 1);
        } else if (isRightSwipe && currentStep > 0) {
            // Swipe right - previous step
            onStepChange(currentStep - 1);
        }

        // Reset
        setSwiping(false);
        setSwipeOffset(0);
        setTouchStart(0);
        setTouchEnd(0);
    }, [swiping, touchStart, touchEnd, currentStep, steps.length, onStepChange]);

    const handleIndicatorClick = useCallback((index: number) => {
        onStepChange(index);
    }, [onStepChange]);

    const handleIndicatorKeyDown = useCallback((e: KeyboardEvent<HTMLButtonElement>, index: number) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onStepChange(index);
        }
    }, [onStepChange]);

    return (
        <div 
            className={cn('relative overflow-hidden', className)} 
            ref={containerRef}
            role="region"
            aria-label="Step navigation"
        >
            {/* Step indicators */}
            <div 
                className="flex justify-center gap-2 mb-4"
                role="tablist"
                aria-label="Steps"
            >
                {steps.map((_, index) => {
                    const stepId = stepIds[index] || `step-${index}`;
                    return (
                        <button
                            key={stepId}
                            onClick={() => handleIndicatorClick(index)}
                            onKeyDown={(e) => handleIndicatorKeyDown(e, index)}
                            className={cn(
                                'h-2 rounded-full transition-all focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2',
                                index === currentStep ? 'w-8 bg-primary' : 'w-2 bg-muted-foreground/30'
                            )}
                            role="tab"
                            aria-selected={index === currentStep}
                            aria-label={`Go to step ${index + 1} of ${steps.length}`}
                            tabIndex={index === currentStep ? 0 : -1}
                        />
                    );
                })}
            </div>

            {/* Swipeable content */}
            <div
                className="relative"
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
                role="tabpanel"
                aria-label={`Step ${currentStep + 1} of ${steps.length}`}
            >
                <div
                    className="flex transition-transform"
                    style={{
                        transform: `translateX(calc(-${currentStep * 100}% + ${swipeOffset}px))`,
                        transitionDuration: swiping ? '0ms' : `${TRANSITION_DURATION_MS}ms`,
                    }}
                >
                    {steps.map((step, index) => {
                        const stepId = stepIds[index] || `step-content-${index}`;
                        return (
                            <div 
                                key={stepId} 
                                className="w-full shrink-0"
                                aria-hidden={index !== currentStep}
                            >
                                {step}
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Screen reader instructions */}
            <div className="sr-only" aria-live="polite">
                Use arrow keys to navigate between steps. Currently on step {currentStep + 1} of {steps.length}.
            </div>
        </div>
    );
}
