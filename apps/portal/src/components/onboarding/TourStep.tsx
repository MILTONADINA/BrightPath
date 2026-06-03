/**
 * TourStep — floating tooltip/popover that points to a target element.
 * Shows step title, description, counter, and navigation buttons.
 * Uses MUI Popper for positioning against the target element.
 */
import { useEffect, useRef, useState, useCallback } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Popper from "@mui/material/Popper";
import Typography from "@mui/material/Typography";
import CloseIcon from "@mui/icons-material/Close";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";

export type TourPlacement = "top" | "bottom" | "left" | "right";

interface TourStepProps {
  target?: string; // CSS selector
  title: string;
  description: string;
  placement?: TourPlacement;
  stepIndex: number;
  totalSteps: number;
  onNext: () => void;
  onPrev: () => void;
  onSkip: () => void;
  isFirst: boolean;
  isLast: boolean;
  visible: boolean;
}

function mapPlacement(p: TourPlacement): "top" | "bottom" | "left" | "right" {
  return p;
}

export function TourStepPopover({
  target,
  title,
  description,
  placement = "bottom",
  stepIndex,
  totalSteps,
  onNext,
  onPrev,
  onSkip,
  isFirst,
  isLast,
  visible,
}: TourStepProps) {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const fallbackRef = useRef<HTMLDivElement>(null);

  const resolveAnchor = useCallback(() => {
    if (!target) {
      setAnchorEl(null);
      return;
    }
    const el = document.querySelector(target) as HTMLElement | null;
    setAnchorEl(el);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [target]);

  useEffect(() => {
    if (!visible) return;
    // Small delay so the DOM is ready (e.g. after route transitions)
    const timer = setTimeout(resolveAnchor, 100);
    return () => clearTimeout(timer);
  }, [visible, resolveAnchor]);

  if (!visible) return null;

  const content = (
    <Paper
      elevation={8}
      sx={{
        p: 2.5,
        maxWidth: 360,
        minWidth: 280,
        zIndex: 1300,
        borderRadius: 2,
        position: "relative",
        animation: "tourFadeIn 0.25s ease",
        "@keyframes tourFadeIn": {
          from: { opacity: 0, transform: "translateY(8px)" },
          to: { opacity: 1, transform: "translateY(0)" },
        },
      }}
    >
      {/* Close button */}
      <IconButton
        size="small"
        onClick={onSkip}
        aria-label="Skip tour"
        sx={{ position: "absolute", top: 4, right: 4 }}
      >
        <CloseIcon fontSize="small" />
      </IconButton>

      {/* Step counter */}
      <Typography
        variant="caption"
        sx={{ color: "text.secondary", fontWeight: 600, mb: 0.5, display: "block" }}
      >
        {stepIndex + 1} of {totalSteps}
      </Typography>

      {/* Title */}
      <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.5, pr: 3 }}>
        {title}
      </Typography>

      {/* Description */}
      <Typography variant="body2" sx={{ color: "text.secondary", mb: 2, lineHeight: 1.6 }}>
        {description}
      </Typography>

      {/* Navigation buttons */}
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Button
          size="small"
          variant="text"
          onClick={onSkip}
          sx={{ textTransform: "none", color: "text.secondary" }}
        >
          Skip
        </Button>
        <Box sx={{ display: "flex", gap: 1 }}>
          {!isFirst && (
            <Button
              size="small"
              variant="outlined"
              onClick={onPrev}
              startIcon={<ChevronLeftIcon />}
              sx={{ textTransform: "none" }}
            >
              Back
            </Button>
          )}
          <Button
            size="small"
            variant="contained"
            onClick={onNext}
            endIcon={!isLast ? <ChevronRightIcon /> : undefined}
            sx={{ textTransform: "none" }}
          >
            {isLast ? "Done" : "Next"}
          </Button>
        </Box>
      </Box>
    </Paper>
  );

  // If we have a valid anchor element, use Popper to position against it
  if (anchorEl) {
    return (
      <Popper
        open
        anchorEl={anchorEl}
        placement={mapPlacement(placement)}
        sx={{ zIndex: 1300 }}
        modifiers={[
          { name: "offset", options: { offset: [0, 16] } },
          { name: "preventOverflow", options: { boundary: "viewport", padding: 16 } },
        ]}
      >
        {content}
      </Popper>
    );
  }

  // No target — render centered on screen
  return (
    <Box
      ref={fallbackRef}
      sx={{
        position: "fixed",
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
        zIndex: 1300,
      }}
    >
      {content}
    </Box>
  );
}
