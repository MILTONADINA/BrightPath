/**
 * Live Activity Feed
 * Platform Admin - Real-time stream of platform events
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";
import NotificationsActiveIcon from "@mui/icons-material/NotificationsActive";
import LoginIcon from "@mui/icons-material/Login";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import PaymentIcon from "@mui/icons-material/Payment";
import SettingsIcon from "@mui/icons-material/Settings";
import ErrorIcon from "@mui/icons-material/Error";
import PauseIcon from "@mui/icons-material/Pause";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import { useLiveActivityFeed } from "@/hooks/usePlatform";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DashboardLayout } from "@/components/DashboardLayout";
import { formatDistanceToNow } from "date-fns";

interface ActivityEvent {
  id: string;
  type: "login" | "signup" | "payment" | "config" | "error";
  message: string;
  tenant_name?: string;
  user_name?: string;
  created_at: string;
}

interface AuditLog {
  id: string;
  action: string;
  entity_type?: string;
  tenant_id?: string;
  user_id?: string;
  created_at: string;
  tenants?: { name?: string };
  profiles?: { full_name?: string };
}

export default function LiveActivityFeed() {
  const [isPaused, setIsPaused] = useState(false);
  const [filterType, setFilterType] = useState<string>("all");

  const { data: rawEvents, isLoading, error: rawEventsError } = useLiveActivityFeed(100, {
    refetchInterval: isPaused ? false : 10000
  });

  const getEventType = (action: string): ActivityEvent["type"] => {
    const act = action.toLowerCase();
    if (act.includes("login") || act.includes("auth")) return "login";
    if (act.includes("create") && act.includes("user")) return "signup";
    if (act.includes("payment") || act.includes("invoice")) return "payment";
    if (act.includes("error") || act.includes("fail")) return "error";
    return "config";
  };

  const getEventIcon = (type: string) => {
    switch (type) {
      case "login": return <LoginIcon className="h-4 w-4 text-blue-600" />;
      case "signup": return <PersonAddIcon className="h-4 w-4 text-green-600" />;
      case "payment": return <PaymentIcon className="h-4 w-4 text-purple-600" />;
      case "config": return <SettingsIcon className="h-4 w-4 text-gray-600" />;
      case "error": return <ErrorIcon className="h-4 w-4 text-red-600" />;
      default: return <NotificationsActiveIcon className="h-4 w-4" />;
    }
  };

  const getEventColor = (type: string) => {
    switch (type) {
      case "login": return "border-blue-200 bg-blue-50";
      case "signup": return "border-green-200 bg-green-50";
      case "payment": return "border-purple-200 bg-purple-50";
      case "config": return "border-gray-200 bg-gray-50";
      case "error": return "border-red-200 bg-red-50";
      default: return "";
    }
  };

  const formatEventMessage = (log: AuditLog): string => {
    return `${log.action} on ${log.entity_type || "resource"}`;
  };

  // Transform audit log data to activity events
  const transformToActivityEvents = (data: unknown[]): ActivityEvent[] => {
    return (data || []).map((item: unknown) => {
      const log = item as AuditLog;
      return {
        id: log.id,
        type: getEventType(log.action || ''),
        message: formatEventMessage(log),
        tenant_name: log.tenants?.name || (log.tenant_id ? "Tenant" : undefined),
        user_name: log.profiles?.full_name || (log.user_id ? "User" : undefined),
        created_at: log.created_at,
      };
    });
  };

  const events = transformToActivityEvents(rawEvents as unknown[]);

  const filteredEvents = filterType === "all"
    ? events
    : events.filter(e => e.type === filterType);

  const counts = {
    all: events.length,
    login: events.filter(e => e.type === "login").length,
    signup: events.filter(e => e.type === "signup").length,
    payment: events.filter(e => e.type === "payment").length,
    error: events.filter(e => e.type === "error").length,
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <CircularProgress className="h-8 w-8 animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  // Error state
  if (rawEventsError) {
    return (
      <ErrorState
        error={rawEventsError}
        title="Failed to load activity feed"
        message="Please try again or contact support."
      />
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Live Activity Feed</h1>
            <p className="text-muted-foreground">
              Real-time stream of platform events
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant={isPaused ? "default" : "secondary"}
              onClick={() => setIsPaused(!isPaused)}
            >
              {isPaused ? <PlayArrowIcon className="h-4 w-4 mr-1" /> : <PauseIcon className="h-4 w-4 mr-1" />}
              {isPaused ? "Resume" : "Pause"}
            </Button>
            {!isPaused && (
              <Badge variant="default" className="animate-pulse">
                🟢 Live
              </Badge>
            )}
          </div>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-5">
          {[
            { label: "All Events", value: counts.all, type: "all" },
            { label: "Logins", value: counts.login, type: "login" },
            { label: "Signups", value: counts.signup, type: "signup" },
            { label: "Payments", value: counts.payment, type: "payment" },
            { label: "Errors", value: counts.error, type: "error" },
          ].map((stat) => (
            <Card
              key={stat.type}
              className={`cursor-pointer ${filterType === stat.type ? "ring-2 ring-primary" : ""}`}
              onClick={() => setFilterType(stat.type)}
            >
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">{stat.label}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stat.value}</div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Feed */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Activity Stream</CardTitle>
              <Select value={filterType} onValueChange={setFilterType}>
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="login">Logins</SelectItem>
                  <SelectItem value="signup">Signups</SelectItem>
                  <SelectItem value="payment">Payments</SelectItem>
                  <SelectItem value="error">Errors</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-[600px] overflow-y-auto">
              {filteredEvents.map((event, index) => (
                <div
                  key={event.id}
                  className={`flex items-center gap-4 p-3 rounded-lg border ${getEventColor(event.type)} ${
                    index === 0 && !isPaused ? "animate-pulse" : ""
                  }`}
                >
                  <div className="shrink-0">{getEventIcon(event.type)}</div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium">{event.message}</p>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      {event.tenant_name && <span>{event.tenant_name}</span>}
                      {event.user_name && <span>• {event.user_name}</span>}
                    </div>
                  </div>
                  <div className="shrink-0 text-xs text-muted-foreground">
                    {formatDistanceToNow(new Date(event.created_at), { addSuffix: true })}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
