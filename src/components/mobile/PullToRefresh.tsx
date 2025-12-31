import { useState, TouchEvent } from 'react';
import RefreshIcon from "@mui/icons-material/Refresh";
import WifiOffIcon from "@mui/icons-material/WifiOff";
import { useNetworkStatus } from '@/hooks/useOffline';
import { cn } from '@/lib/utils';

interface PullToRefreshProps {
    onRefresh: () => Promise<void>;
    children: React.ReactNode;
    threshold?: number;
}

export function PullToRefresh({ onRefresh, children, threshold = 80 }: PullToRefreshProps) {
    const { isOnline } = useNetworkStatus();
    const [pulling, setPulling] = useState(false);
    const [pullDistance, setPullDistance] = useState(0);
    const [refreshing, setRefreshing] = useState(false);
    const [startY, setStartY] = useState(0);

    const handleTouchStart = (e: TouchEvent) => {
        // Only allow pull-to-refresh at top of page
        if (window.scrollY === 0) {
            setStartY(e.touches[0].clientY);
            setPulling(true);
        }
    };

    const handleTouchMove = (e: TouchEvent) => {
        if (!pulling) return;

        const currentY = e.touches[0].clientY;
        const distance = currentY - startY;

        if (distance > 0) {
            setPullDistance(Math.min(distance, threshold * 1.5));
        }
    };

    const handleTouchEnd = async () => {
        if (!pulling) return;

        if (pullDistance >= threshold && !refreshing && isOnline) {
            setRefreshing(true);
            try {
                await onRefresh();
            } finally {
                setRefreshing(false);
            }
        }

        setPulling(false);
        setPullDistance(0);
    };

    const pullPercentage = Math.min((pullDistance / threshold) * 100, 100);
    const shouldTrigger = pullDistance >= threshold;

    return (
        <div
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            className="relative"
        >
            {/* Pull indicator */}
            <div
                className={cn(
                    'absolute top-0 left-0 right-0 flex items-center justify-center transition-all',
                    'bg-gradient-to-b from-primary/10 to-transparent',
                    refreshing && 'opacity-100',
                    !refreshing && pullDistance > 0 && 'opacity-100',
                    !refreshing && pullDistance === 0 && 'opacity-0'
                )}
                style={{
                    height: `${Math.max(pullDistance, refreshing ? 60 : 0)}px`,
                    transitionDuration: refreshing || pullDistance === 0 ? '300ms' : '0ms',
                }}
            >
                <div className="flex flex-col items-center gap-1">
                    {!isOnline ? (
                        <>
                            <WifiOffIcon className="h-6 w-6 text-muted-foreground" />
                            <span className="text-xs text-muted-foreground">Offline</span>
                        </>
                    ) : refreshing ? (
                        <>
                            <RefreshIcon className="h-6 w-6 animate-spin text-primary" />
                            <span className="text-xs text-primary">Refreshing...</span>
                        </>
                    ) : (
                        <>
                            <RefreshIcon
                                className={cn(
                                    'h-6 w-6 transition-all',
                                    shouldTrigger ? 'text-primary rotate-180' : 'text-muted-foreground'
                                )}
                                style={{ transform: `rotate(${pullPercentage * 3.6}deg)` }}
                            />
                            <span className={cn('text-xs', shouldTrigger ? 'text-primary' : 'text-muted-foreground')}>
                                {shouldTrigger ? 'Release to refresh' : 'Pull to refresh'}
                            </span>
                        </>
                    )}
                </div>
            </div>

            {/* Content */}
            <div
                style={{
                    transform: refreshing ? `translateY(60px)` : `translateY(${pullDistance}px)`,
                    transition: refreshing || pullDistance === 0 ? 'transform 300ms' : 'none',
                }}
            >
                {children}
            </div>
        </div>
    );
}
