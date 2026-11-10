import { useEffect, useRef, useState } from "react";
import Box from "@mui/material/Box";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { SxProps, Theme } from "@mui/material/styles";

interface VirtualizedListProps<T> {
  items: T[];
  renderItem: (item: T, index: number) => React.ReactNode;
  itemHeight: number;
  overscan?: number;
  className?: string;
  sx?: SxProps<Theme>;
}

/**
 * Virtualized list component for rendering large datasets efficiently
 * Only renders items visible in the viewport
 */
export function VirtualizedList<T>({
  items,
  renderItem,
  itemHeight,
  overscan = 3,
  className,
  sx,
}: VirtualizedListProps<T>) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [containerHeight, setContainerHeight] = useState(600);

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    const handleScroll = () => {
      setScrollTop(container.scrollTop);
    };

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        setContainerHeight(entry.contentRect.height);
      }
    });

    container.addEventListener("scroll", handleScroll);
    resizeObserver.observe(container);

    return () => {
      container.removeEventListener("scroll", handleScroll);
      resizeObserver.disconnect();
    };
  }, []);

  const totalHeight = items.length * itemHeight;

  // Calculate visible range
  const startIndex = Math.max(0, Math.floor(scrollTop / itemHeight) - overscan);
  const endIndex = Math.min(
    items.length,
    Math.ceil((scrollTop + containerHeight) / itemHeight) + overscan
  );

  const visibleItems = items.slice(startIndex, endIndex);

  return (
    <ScrollArea className={className} sx={sx} ref={scrollRef}>
      <Box sx={{ height: totalHeight, position: "relative" }}>
        <Box
          sx={{
            position: "absolute",
            top: startIndex * itemHeight,
            width: "100%",
          }}
        >
          {visibleItems.map((item, index) => (
            <Box key={startIndex + index} sx={{ height: itemHeight }}>
              {renderItem(item, startIndex + index)}
            </Box>
          ))}
        </Box>
      </Box>
    </ScrollArea>
  );
}