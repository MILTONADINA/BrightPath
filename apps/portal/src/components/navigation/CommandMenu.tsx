/**
 * Global command palette (Cmd/Ctrl+K) for quick navigation
 * Provides quick access to students, invoices, classes, actions
 */

import type { SvgIconProps } from "@mui/material/SvgIcon";
import React, { useEffect, useState } from "react";
import BarChartIcon from "@mui/icons-material/BarChart";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ChatIcon from "@mui/icons-material/Chat";
import DescriptionIcon from "@mui/icons-material/Description";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import ReceiptIcon from "@mui/icons-material/Receipt";
import SettingsIcon from "@mui/icons-material/Settings";
import { useNavigate } from "react-router-dom";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useAuth } from "@/contexts/AuthContext";
import { useCapabilities } from "@/hooks/useCapabilities";

interface MenuCommand {
  label: string;
  path: string;
  icon: React.ComponentType<SvgIconProps>;
  action: () => void;
  keywords?: string[];
}

export function CommandMenu() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const { user, isLoading: authLoading } = useAuth();
  const { canAccessRoute, isCapabilityLoading } = useCapabilities();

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
      path: "/students",
      icon: PeopleIcon,
      action: () => void navigate("/students"),
      keywords: ["students", "learners", "pupils"],
    },
    {
      label: "Invoices",
      path: "/finance/invoices",
      icon: ReceiptIcon,
      action: () => void navigate("/finance/invoices"),
      keywords: ["fees", "payments", "billing"],
    },
    {
      label: "Classes",
      path: "/classes",
      icon: MenuBookIcon,
      action: () => void navigate("/classes"),
      keywords: ["classes", "forms", "streams"],
    },
    {
      label: "Calendar",
      path: "/calendar",
      icon: CalendarTodayIcon,
      action: () => void navigate("/calendar"),
      keywords: ["events", "schedule", "timetable"],
    },
    {
      label: "Reports",
      path: "/analytics",
      icon: BarChartIcon,
      action: () => void navigate("/analytics"),
      keywords: ["analytics", "reports", "statistics"],
    },
    {
      label: "Messages",
      path: "/messaging/inbox",
      icon: ChatIcon,
      action: () => void navigate("/messaging/inbox"),
      keywords: ["messages", "communication", "notifications"],
    },
    {
      label: "Grades",
      path: "/grades/manager",
      icon: DescriptionIcon,
      action: () => void navigate("/grades/manager"),
      keywords: ["grades", "marks", "scores", "assessments"],
    },
    {
      label: "Settings",
      path: "/settings",
      icon: SettingsIcon,
      action: () => void navigate("/settings"),
      keywords: ["settings", "preferences", "configuration"],
    },
  ];
  const handleSelect = (item: MenuCommand) => {
    setOpen(false);
    setQuery("");
    item.action();
  };

  if (authLoading || isCapabilityLoading || !user) return null;
  const visibleCommands = commands.filter((item) => canAccessRoute(item.path));
  const normalizedQuery = query.trim().toLowerCase();
  const filteredCommands = visibleCommands.filter((item) =>
    !normalizedQuery ||
    item.label.toLowerCase().includes(normalizedQuery) ||
    item.keywords?.some((keyword) => keyword.includes(normalizedQuery))
  );

  return (
    <CommandDialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) setQuery("");
      }}
    >
      <CommandInput
        placeholder="Search or jump to..."
        value={query}
        onValueChange={setQuery}
      />
      <CommandList>
        {filteredCommands.length === 0 && (
          <CommandEmpty>No results found.</CommandEmpty>
        )}
        <CommandGroup heading="Navigation">
          {filteredCommands.map((item) => {
            const Icon = item.icon;
            return (
              <CommandItem
                key={item.label}
                onSelect={() => handleSelect(item)}
              >
                <Icon sx={{ mr: 1, height: 16, width: 16 }} />
                <React.Fragment>{item.label}</React.Fragment>
              </CommandItem>
            );
          })}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
