/**
 * Live Activity Feed
 * Platform Admin - Real-time stream of platform events
 */

import { useState } from "react";
import { onActivate } from "@/lib/a11y/activate";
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
import Box from "@mui/material/Box";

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
const LIVE_ACTIVITY_WINDOW = 100;

export default function LiveActivityFeed() {
  const [isPaused, setIsPaused] = useState(false);
  const [filterType, setFilterType] = useState<string>("all");

  const { data: rawEvents, isLoading, error: rawEventsError } = useLiveActivityFeed(LIVE_ACTIVITY_WINDOW, {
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
      case "login": return <LoginIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />;
      case "signup": return <PersonAddIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
      case "payment": return <PaymentIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />;
      case "config": return <SettingsIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />;
      case "error": return <ErrorIcon sx={{ height: 16, width: 16, color: 'error.main' }} />;
      default: return <NotificationsActiveIcon sx={{ height: 16, width: 16 }} />;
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

  // INV-TRUTH-004: these category counts reduce only the newest capped audit
  // window; global-looking labels previously overstated them as complete.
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
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress size={32} />
        </Box>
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
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Live Activity Feed</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Real-time stream of platform events
            </Box>
          </div>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Button
              variant={isPaused ? "default" : "secondary"}
              onClick={() => setIsPaused(!isPaused)}
            >
              {isPaused ? <PlayArrowIcon sx={{ height: 16, width: 16, mr: 0.5 }} /> : <PauseIcon sx={{ height: 16, width: 16, mr: 0.5 }} />}
              {isPaused ? "Resume" : "Pause"}
            </Button>
            {!isPaused && (
              <Badge variant="default" sx={{ animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite' }}>
                🟢 Live
              </Badge>
            )}
          </Box>
        </Box>

        {/* Stats */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(5, 1fr)' } ,  display: 'grid', gap: 2 }}>
          {[
            { label: `Events loaded (${LIVE_ACTIVITY_WINDOW} maximum)`, value: counts.all, type: "all" },
            { label: `Logins in ${LIVE_ACTIVITY_WINDOW} most recent events`, value: counts.login, type: "login" },
            { label: `Signups in ${LIVE_ACTIVITY_WINDOW} most recent events`, value: counts.signup, type: "signup" },
            { label: `Payments in ${LIVE_ACTIVITY_WINDOW} most recent events`, value: counts.payment, type: "payment" },
            { label: `Errors in ${LIVE_ACTIVITY_WINDOW} most recent events`, value: counts.error, type: "error" },
          ].map((stat) => (
            <Card
              key={stat.type}
              className={`cursor-pointer ${filterType === stat.type ? "ring-2 ring-primary" : ""}`}
              onClick={() => setFilterType(stat.type)} role="button" tabIndex={0} onKeyDown={onActivate(() => { setFilterType(stat.type) })}>
              <CardHeader sx={{ pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle>
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stat.value}</Box>
              </CardContent>
            </Card>
          ))}
        </Box>

        {/* Feed */}
        <Card>
          <CardHeader>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <CardTitle>Activity Stream</CardTitle>
              <Select value={filterType} onValueChange={setFilterType}>
                <SelectTrigger sx={{ width: 128 }}>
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
            </Box>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, maxHeight: '600px', overflowY: 'auto' }}>
              {filteredEvents.map((event, index) => (
                <div
                  key={event.id}
                  className={`flex items-center gap-4 p-3 rounded-lg border ${getEventColor(event.type)} ${
                    index === 0 && !isPaused ? "animate-pulse" : ""
                  }`}
                >
                  <Box sx={{ flexShrink: 0 }}>{getEventIcon(event.type)}</Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Box component="p" sx={{ fontWeight: 500 }}>{event.message}</Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.75rem', color: 'text.secondary' }}>
                      {event.tenant_name && <span>{event.tenant_name}</span>}
                      {event.user_name && <span>• {event.user_name}</span>}
                    </Box>
                  </Box>
                  <Box sx={{ flexShrink: 0, fontSize: '0.75rem', color: 'text.secondary' }}>
                    {formatDistanceToNow(new Date(event.created_at), { addSuffix: true })}
                  </Box>
                </div>
              ))}
            </Box>
          </CardContent>
        </Card>
      </Box>
    </DashboardLayout>
  );
}
