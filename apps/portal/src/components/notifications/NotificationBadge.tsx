import React, { useState } from "react";
import { onActivate } from "@/lib/a11y/activate";
import NotificationsIcon from "@mui/icons-material/Notifications";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatDistanceToNow } from "date-fns";
import { useNotificationPreview, useUnreadNotificationsCount, useMarkNotificationAsRead, useMarkAllNotificationsAsRead } from "@/hooks/useNotifications";
import { Box } from "@mui/material";

/** Format a timestamp safely — guards against undefined/invalid created_at so
 * `new Date(undefined)` (Invalid Date) never throws a RangeError in render. */
function safeRelativeTime(value?: string): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return formatDistanceToNow(date, { addSuffix: true });
}

interface NotificationDisplay {
  id: string;
  title: string;
  message: string;
  type: string;
  priority: "high" | "normal" | "low";
  read: boolean;
  created_at: string;
}

export const NotificationBadge = React.memo(function NotificationBadge() {
  const [open, setOpen] = useState(false);
  const { data: notifications = [], isLoading } = useNotificationPreview(20);
  const { data: unreadCount = 0 } = useUnreadNotificationsCount();
  const markAsReadMutation = useMarkNotificationAsRead();
  const markAllAsReadMutation = useMarkAllNotificationsAsRead();

  // Transform notifications for display
  const displayNotifications: NotificationDisplay[] = notifications.map((notif) => {
    // Determine type and priority from metadata or status
    const metadata = notif.metadata as Record<string, unknown> | undefined;
    const type = metadata?.type as string || "general";
    const priority = metadata?.priority as "high" | "normal" | "low" || "normal";
    const isRead = notif.status !== "pending";

    return {
      id: notif.id,
      title: notif.subject || "Notification",
      message: notif.body || "",
      type,
      priority,
      read: isRead,
      created_at: notif.created_at,
    };
  });

  const markAsRead = (id: string) => {
    markAsReadMutation.mutate(id);
  };

  const markAllAsRead = () => {
    markAllAsReadMutation.mutate();
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high":
        return "error.main";
      case "normal":
        return "primary.main";
      case "low":
        return "text.secondary";
      default:
        return "text.secondary";
    }
  };

  const getTypeIcon = () => {
    return <NotificationsIcon sx={{ height: 16, width: 16 }} />;
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" sx={{ position: 'relative' }} aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}>
          <NotificationsIcon sx={{ height: 20, width: 20 }} aria-hidden="true" />
          {unreadCount > 0 && (
            <Badge
              variant="destructive"
              sx={{ position: 'absolute', top: -4, right: -4, height: 20, width: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', p: 0, fontSize: '0.75rem' }}
            >
              {unreadCount > 9 ? "9+" : unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent sx={{ width: 320, p: 0 }} align="end">
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, borderBottom: 1, borderColor: 'divider' }}>
          <Box component="h3" sx={{ fontWeight: 600 }}>Notifications</Box>
          {unreadCount > 0 && (
            <Button variant="ghost" size="sm" onClick={() => markAllAsRead()}>
              Mark all read
            </Button>
          )}
        </Box>
        <ScrollArea sx={{ height: '400px' }}>
          {isLoading ? (
            <Box sx={{ p: 2, textAlign: 'center', color: 'text.secondary' }}>
              Loading notifications...
            </Box>
          ) : displayNotifications.length === 0 ? (
            <Box sx={{ p: 2, textAlign: 'center', color: 'text.secondary' }}>
              No notifications
            </Box>
          ) : (
            <Box sx={{ '& > *:not(:last-child)': { borderBottom: 1, borderColor: 'divider' } }}>
              {displayNotifications.map((notification) => (
                <Box
                  key={notification.id}
                  sx={{
                    p: 2,
                    '&:hover': { bgcolor: 'action.hover' },
                    cursor: 'pointer',
                    transition: 'background-color 0.2s',
                    bgcolor: !notification.read ? 'action.selected' : 'transparent',
                  }}
                  onClick={() => {
                    markAsRead(notification.id);
                    setOpen(false);
                  }} role="button" tabIndex={0} onKeyDown={onActivate(() => { {
                    markAsRead(notification.id);
                    setOpen(false);
                  } })}>
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                    <Box sx={{ color: getPriorityColor(notification.priority) }}>
                      {getTypeIcon()}
                    </Box>
                    <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                      <Box component="p" sx={{ fontWeight: 500, fontSize: '0.875rem' }}>{notification.title}</Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {notification.message}
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        {safeRelativeTime(notification.created_at)}
                      </Box>
                    </Box>
                    {!notification.read && (
                      <Box sx={{ height: 8, width: 8, borderRadius: '50%', bgcolor: 'primary.main' }} />
                    )}
                  </Box>
                </Box>
              ))}
            </Box>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
});
