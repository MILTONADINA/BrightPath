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
import { cn } from "@/lib/utils";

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
          className={cn(
            "inline-flex items-center justify-center rounded-full p-1 text-muted-foreground hover:text-foreground transition-colors",
            className
          )}
          aria-label="Show help"
        >
          <IconComponent className="h-4 w-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent side={side} className="w-80">
        {title && <h4 className="font-semibold mb-2">{title}</h4>}
        <div className="text-sm text-muted-foreground">
          {typeof content === "string" ? <p>{content}</p> : content}
        </div>
      </PopoverContent>
    </Popover>
  );
}

