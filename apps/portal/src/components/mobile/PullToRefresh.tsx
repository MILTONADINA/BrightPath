import { useState, TouchEvent } from 'react';
import RefreshIcon from "@mui/icons-material/Refresh";
import WifiOffIcon from "@mui/icons-material/WifiOff";
import { useNetworkStatus } from '@/hooks/useOffline';
import { Box } from "@mui/material";
import { reportActionError } from "@/components/shared/guardAction";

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
            } catch (error) {
                reportActionError(error, "Refresh failed");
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
        <Box
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={() => { void handleTouchEnd(); /* handleTouchEnd catches its own errors */ }}
            sx={{ position: 'relative' }}
        >
            {/* Pull indicator */}
            <Box
                sx={{
                    position: 'absolute', top: 0, left: 0, right: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    transition: 'all 300ms',
                    background: 'linear-gradient(to bottom, rgba(var(--primary-rgb), 0.1), transparent)',
                    opacity: refreshing || pullDistance > 0 ? 1 : 0,
                    height: `${Math.max(pullDistance, refreshing ? 60 : 0)}px`,
                    transitionDuration: refreshing || pullDistance === 0 ? '300ms' : '0ms',
                }}
            >
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5 }}>
                    {!isOnline ? (
                        <>
                            <WifiOffIcon sx={{ height: 24, width: 24, color: 'text.secondary' }} />
                            <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Offline</Box>
                        </>
                    ) : refreshing ? (
                        <>
                            <RefreshIcon sx={{ height: 24, width: 24, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
                            <Box component="span" sx={{ fontSize: '0.75rem', color: 'primary.main' }}>Refreshing...</Box>
                        </>
                    ) : (
                        <>
                            <RefreshIcon
                                sx={{ height: 24, width: 24, transition: 'all 150ms', color: shouldTrigger ? 'primary.main' : 'text.secondary', transform: `rotate(${pullPercentage * 3.6}deg)` }}
                            />
                            <Box component="span" sx={{ fontSize: '0.75rem', color: shouldTrigger ? 'primary.main' : 'text.secondary' }}>
                                {shouldTrigger ? 'Release to refresh' : 'Pull to refresh'}
                            </Box>
                        </>
                    )}
                </Box>
            </Box>

            {/* Content */}
            <Box
                sx={{
                    transform: refreshing ? 'translateY(60px)' : `translateY(${pullDistance}px)`,
                    transition: refreshing || pullDistance === 0 ? 'transform 300ms' : 'none',
                }}
            >
                {children}
            </Box>
        </Box>
    );
}
