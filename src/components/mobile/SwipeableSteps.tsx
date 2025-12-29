import { useState, useRef, TouchEvent, ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface SwipeableStepsProps {
    steps: ReactNode[];
    currentStep: number;
    onStepChange: (step: number) => void;
    className?: string;
}

export function SwipeableSteps({ steps, currentStep, onStepChange, className }: SwipeableStepsProps) {
    const [touchStart, setTouchStart] = useState(0);
    const [touchEnd, setTouchEnd] = useState(0);
    const [swiping, setSwiping] = useState(false);
    const [swipeOffset, setSwipeOffset] = useState(0);
    const containerRef = useRef<HTMLDivElement>(null);

    const minSwipeDistance = 50;

    const handleTouchStart = (e: TouchEvent) => {
        setTouchEnd(0);
        setTouchStart(e.targetTouches[0].clientX);
        setSwiping(true);
    };

    const handleTouchMove = (e: TouchEvent) => {
        if (!swiping) return;

        const currentTouch = e.targetTouches[0].clientX;
        const diff = currentTouch - touchStart;

        // Limit swipe offset to prevent over-swiping
        const maxOffset = containerRef.current?.offsetWidth || 0;
        const limitedOffset = Math.max(-maxOffset * 0.3, Math.min(maxOffset * 0.3, diff));

        setSwipeOffset(limitedOffset);
        setTouchEnd(currentTouch);
    };

    const handleTouchEnd = () => {
        if (!swiping) return;

        const distance = touchStart - touchEnd;
        const isLeftSwipe = distance > minSwipeDistance;
        const isRightSwipe = distance < -minSwipeDistance;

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
    };

    return (
        <div className={cn('relative overflow-hidden', className)} ref={containerRef}>
            {/* Step indicators */}
            <div className="flex justify-center gap-2 mb-4">
                {steps.map((_, index) => (
                    <button
                        key={index}
                        onClick={() => onStepChange(index)}
                        className={cn(
                            'h-2 rounded-full transition-all',
                            index === currentStep ? 'w-8 bg-primary' : 'w-2 bg-muted-foreground/30'
                        )}
                        aria-label={`Go to step ${index + 1}`}
                    />
                ))}
            </div>

            {/* Swipeable content */}
            <div
                className="relative"
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
            >
                <div
                    className="flex transition-transform"
                    style={{
                        transform: `translateX(calc(-${currentStep * 100}% + ${swipeOffset}px))`,
                        transitionDuration: swiping ? '0ms' : '300ms',
                    }}
                >
                    {steps.map((step, index) => (
                        <div key={index} className="w-full flex-shrink-0">
                            {step}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
