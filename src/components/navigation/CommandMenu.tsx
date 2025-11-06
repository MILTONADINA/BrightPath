/**
 * Global command palette (Cmd/Ctrl+K) for quick navigation
 * Provides quick access to students, invoices, classes, actions
 */

import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  Users,
  Receipt,
  BookOpen,
  Calendar,
  Settings,
  FileText,
  BarChart3,
  MessageSquare,
} from "lucide-react";

interface MenuCommand {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  action: () => void;
  keywords?: string[];
}

export function CommandMenu() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((open) => !open);
      }
    };

    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  const commands: MenuCommand[] = [
    {
      label: "Students",
      icon: Users,
      action: () => navigate("/students"),
      keywords: ["students", "learners", "pupils"],
    },
    {
      label: "Invoices",
      icon: Receipt,
      action: () => navigate("/fees/invoices"),
      keywords: ["fees", "payments", "billing"],
    },
    {
      label: "Classes",
      icon: BookOpen,
      action: () => navigate("/classes"),
      keywords: ["classes", "forms", "streams"],
    },
    {
      label: "Calendar",
      icon: Calendar,
      action: () => navigate("/calendar"),
      keywords: ["events", "schedule", "timetable"],
    },
    {
      label: "Reports",
      icon: BarChart3,
      action: () => navigate("/analytics"),
      keywords: ["analytics", "reports", "statistics"],
    },
    {
      label: "Messages",
      icon: MessageSquare,
      action: () => navigate("/messaging"),
      keywords: ["messages", "communication", "notifications"],
    },
    {
      label: "Grades",
      icon: FileText,
      action: () => navigate("/grades"),
      keywords: ["grades", "marks", "scores", "assessments"],
    },
    {
      label: "Settings",
      icon: Settings,
      action: () => navigate("/settings"),
      keywords: ["settings", "preferences", "configuration"],
    },
  ];

  const handleSelect = (item: MenuCommand) => {
    setOpen(false);
    item.action();
  };

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder="Search or jump to..." />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>
        <CommandGroup heading="Navigation">
          {commands.map((item) => {
            // Use React.createElement to ensure proper element creation
            // This prevents React from treating the component function as a child
            const IconComponent = item.icon;
            const iconElement = React.createElement(IconComponent, {
              className: "mr-2 h-4 w-4"
            });
            return (
              <CommandItem
                key={item.label}
                onSelect={() => handleSelect(item)}
              >
                {iconElement}
                <span>{item.label}</span>
              </CommandItem>
            );
          })}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
