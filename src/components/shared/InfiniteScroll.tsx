import { useEffect } from "react";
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
        <div ref={targetRef} className="flex justify-center py-4">
          {isLoading && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <CircularProgress className="h-4 w-4 animate-spin" />
              Loading more...
            </div>
          )}
        </div>
      )}

      {!hasMore && (
        <div className="text-center py-4 text-muted-foreground text-sm">
          No more items to load
        </div>
      )}
    </>
  );
}