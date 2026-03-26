import { useEffect } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import CircularProgress from "@mui/material/CircularProgress";
import { useIntersectionObserver } from "@/hooks/useIntersectionObserver";

interface InfiniteScrollProps {
  loadMore: () => void;
  hasMore: boolean;
  isLoading: boolean;
  children: React.ReactNode;
}

/**
 * Infinite scroll component that loads more data when scrolling to bottom
 */
export function InfiniteScroll({
  loadMore,
  hasMore,
  isLoading,
  children,
}: InfiniteScrollProps) {
  const { targetRef, isIntersecting } = useIntersectionObserver({
    threshold: 0.1,
    rootMargin: "100px",
  });

  useEffect(() => {
    if (isIntersecting && hasMore && !isLoading) {
      loadMore();
    }
  }, [isIntersecting, hasMore, isLoading, loadMore]);

  return (
    <>
      {children}

      {hasMore && (
        <Box ref={targetRef} sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
          {isLoading && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary' }}>
              <CircularProgress sx={{  height: '1rem', width: '1rem' ,  animation: 'spin 1s linear infinite'  }} />
              Loading more...
            </Box>
          )}
        </Box>
      )}

      {!hasMore && (
        <Typography sx={{ textAlign: 'center', py: 2, color: 'text.secondary', fontSize: '0.875rem' }}>
          No more items to load
        </Typography>
      )}
    </>
  );
}
