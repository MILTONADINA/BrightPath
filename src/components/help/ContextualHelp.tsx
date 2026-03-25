/**
 * Contextual Help Component
 * Info icons with extended help tooltips
 * Matches specification: Contextual help (info icons next to complex fields)
 */

import { useState } from "react";
import HelpIcon from "@mui/icons-material/Help";
import InfoIcon from "@mui/icons-material/Info";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Box } from "@mui/material";

interface ContextualHelpProps {
  content: string | React.ReactNode;
  title?: string;
  icon?: "info" | "help";
  className?: string;
  side?: "top" | "bottom" | "left" | "right";
}

export function ContextualHelp({
  content,
  title,
  icon = "info",
  className,
  side = "top",
}: ContextualHelpProps) {
  const [open, setOpen] = useState(false);

  const IconComponent = icon === "help" ? HelpCircle : Info;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={className}
          aria-label="Show help"
        >
          <IconComponent sx={{ height: 16, width: 16 }} />
        </button>
      </PopoverTrigger>
      <PopoverContent side={side} sx={{ width: 320 }}>
        {title && <Box component="h4" sx={{ fontWeight: 600, mb: 1 }}>{title}</Box>}
        <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
          {typeof content === "string" ? <p>{content}</p> : content}
        </Box>
      </PopoverContent>
    </Popover>
  );
}

