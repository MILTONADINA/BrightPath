/**
 * TourOverlay — backdrop that highlights the current target element.
 * Renders a dark overlay with a "cutout" around the target element.
 * Clicking the overlay skips the tour.
 */
import { useEffect, useState, useCallback } from "react";
import { onActivate } from "@/lib/a11y/activate";
import Box from "@mui/material/Box";

interface TourOverlayProps {
  targetSelector?: string;
  onClickOverlay: () => void;
  visible: boolean;
}

interface CutoutRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function TourOverlay({ targetSelector, onClickOverlay, visible }: TourOverlayProps) {
  const [cutout, setCutout] = useState<CutoutRect | null>(null);

  const computeCutout = useCallback(() => {
    if (!targetSelector) {
      setCutout(null);
      return;
    }
    const el = document.querySelector(targetSelector) as HTMLElement | null;
    if (!el) {
      setCutout(null);
      return;
    }
    const rect = el.getBoundingClientRect();
    const padding = 8;
    setCutout({
      top: rect.top - padding,
      left: rect.left - padding,
      width: rect.width + padding * 2,
      height: rect.height + padding * 2,
    });
  }, [targetSelector]);

  useEffect(() => {
    if (!visible) return;
    computeCutout();

    // Recompute on scroll/resize so the cutout follows the element
    const handler = () => computeCutout();
    window.addEventListener("scroll", handler, true);
    window.addEventListener("resize", handler);
    return () => {
      window.removeEventListener("scroll", handler, true);
      window.removeEventListener("resize", handler);
    };
  }, [visible, computeCutout]);

  if (!visible) return null;

  // When there is no target, render a simple semi-transparent backdrop
  if (!cutout) {
    return (
      <Box
        onClick={onClickOverlay}
        sx={{
          position: "fixed",
          inset: 0,
          zIndex: 1299, // just below MUI modal default (1300)
          bgcolor: "rgba(0,0,0,0.55)",
          transition: "opacity 0.3s ease",
          cursor: "pointer",
        }} role="button" tabIndex={0} onKeyDown={onActivate(() => onClickOverlay())} />
    );
  }

  // SVG overlay with a rectangular cutout
  return (
    <Box
      onClick={onClickOverlay}
      sx={{
        position: "fixed",
        inset: 0,
        zIndex: 1299,
        cursor: "pointer",
        transition: "opacity 0.3s ease",
      }} role="button" tabIndex={0} onKeyDown={onActivate(() => onClickOverlay())}>
      <Box
        component="svg"
        width="100%"
        height="100%"
        sx={{ position: "absolute", inset: 0 }}
      >
        <defs>
          <mask id="tour-overlay-mask">
            {/* White = visible (dark overlay), black = transparent (cutout) */}
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            <rect
              x={cutout.left}
              y={cutout.top}
              width={cutout.width}
              height={cutout.height}
              rx="8"
              ry="8"
              fill="black"
            />
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(0,0,0,0.55)"
          mask="url(#tour-overlay-mask)"
        />
      </Box>
    </Box>
  );
}
