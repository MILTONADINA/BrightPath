import { useState } from "react";
import CheckIcon from "@mui/icons-material/Check";
import DeleteIcon from "@mui/icons-material/Delete";
import NotificationsIcon from "@mui/icons-material/Notifications";
import RefreshIcon from "@mui/icons-material/Refresh";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useNotificationPreview, useUnreadNotificationsCount, useMarkNotificationAsRead, useMarkAllNotificationsAsRead, useDeleteNotification } from "@/hooks/useNotifications";
import { formatDistanceToNow } from "date-fns";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Box } from "@mui/material";

/** Format a timestamp safely — guards against undefined/invalid created_at so
 * `new Date(undefined)` (Invalid Date) never throws a RangeError in render. */
function safeRelativeTime(value?: string): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return formatDistanceToNow(date, { addSuffix: true });
}

/** First channel as an uppercase initial — tolerant of a missing channel/array. */
function channelInitial(channel?: string, channels?: string[]): string {
  const value = channel ?? (Array.isArray(channels) ? channels[0] : undefined);
  return value && value.length > 0 ? value[0].toUpperCase() : "?";
}

export function NotificationCenter() {
  const [filter, setFilter] = useState<string>("all");
  const { data: notifications, isLoading, refetch } = useNotificationPreview(100);
  const { data: aggregateUnreadCount } = useUnreadNotificationsCount();
  const markAsRead = useMarkNotificationAsRead();
  const markAllAsRead = useMarkAllNotificationsAsRead();
  const deleteNotification = useDeleteNotification();

  const filteredNotifications = notifications?.filter((notification) => {
    if (filter === "all") return true;
    if (filter === "unread") return notification.status === "pending";
    return notification.channel === filter;
  }) || [];

  // INV-TRUTH-004: the badge describes all unread notifications, not this capped page.
  const unreadCount = aggregateUnreadCount ?? 0;

  const notificationTypes = [
    { value: "all", label: "All Notifications" },
    { value: "unread", label: "Unread Only" },
    { value: "payment_due", label: "Payment Due" },
    { value: "assessment_due", label: "Assessments" },
    { value: "attendance_required", label: "Attendance" },
    { value: "announcement", label: "Announcements" },
  ];

  // Failures are toasted by each mutation's onError
  const handleMarkAsRead = (id: string) => {
    markAsRead.mutate(id);
  };

  const handleDelete = (id: string) => {
    deleteNotification.mutate(id);
  };

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: { sm: 'space-between' }, gap: { sm: 1.5 } }}>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: { md: '1rem' } }}>
            <NotificationsIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
            Notifications
            {unreadCount > 0 && (
              <Badge variant="destructive" sx={{ ml: 1, fontSize: '0.75rem' }}>
                {unreadCount}
              </Badge>
            )}
          </CardTitle>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: { sm: 0.75 }, flexWrap: 'wrap' }}>
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger sx={{ width: { sm: '180px' }, minHeight: { sm: '40px' } }}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {notificationTypes.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="icon"
              onClick={() => void refetch()}
              disabled={isLoading}
              sx={{ minHeight: { sm: '40px' }, minWidth: { sm: '40px' } }}
              aria-label="Refresh"
            >
              <RefreshIcon sx={{ height: { sm: 12 }, width: { sm: 12 }, animation: isLoading ? 'spin 1s linear infinite' : 'none' }} />
            </Button>
            {unreadCount > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => markAllAsRead.mutate()}
                disabled={markAllAsRead.isPending}
                sx={{ minHeight: { sm: '40px' } }}
              >
                <CheckIcon sx={{ height: { sm: 12 }, width: { sm: 12 }, mr: 1 }} />
                <Box component="span" sx={{ display: { sm: 'inline' } }}>Mark All Read</Box>
                <Box component="span" sx={{ display: { sm: 'none' } }}>All Read</Box>
              </Button>
            )}
          </Box>
        </Box>
      </CardHeader>
      <CardContent>
        <ScrollArea sx={{ height: { md: '360px' } }}>
          {isLoading ? (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 128 }}>
              <Box sx={{ animation: 'spin 1s linear infinite', borderRadius: '50%', height: { sm: 24 }, width: { sm: 24 }, border: 2, borderColor: 'primary.main', borderTopColor: 'transparent' }}></Box>
            </Box>
          ) : filteredNotifications.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 4 }}>
              <NotificationsIcon sx={{ height: { md: 32 }, width: { md: 32 }, color: 'text.secondary', mx: 'auto', mb: { sm: 1.5 } }} />
              <Box component="p" sx={{ color: 'text.secondary', fontSize: { sm: '0.875rem' } }}>
                {filter === "unread" ? "No unread notifications" : "No notifications"}
              </Box>
            </Box>
          ) : (
            <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 } }}>
              {filteredNotifications.map((notification, index) => (
                <Box key={notification.id}>
                  <Box sx={{
                    display: 'flex', alignItems: 'flex-start',
                    gap: { xs: 1.5, sm: 1 },
                    p: { xs: 1.5, sm: 1.25 },
                    borderRadius: 1,
                    transition: 'background-color 0.2s',
                    ...(notification.status === "pending"
                      ? { bgcolor: 'info.light', borderLeft: 4, borderColor: 'info.main' }
                      : { '&:hover': { bgcolor: 'action.hover' } }),
                  }}>
                    <Box sx={{ flexShrink: 0 }}>
                      <Avatar sx={{ height: { sm: 28 }, width: { sm: 28 } }}>
                        <AvatarFallback sx={{ fontSize: '0.75rem' }}>
                          {channelInitial(notification.channel, notification.channels)}
                        </AvatarFallback>
                      </Avatar>
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: { sm: 0.75 }, mb: 0.5, flexWrap: 'wrap' }}>
                        <Box component="span" sx={{ fontSize: { sm: '1rem' } }}>
                          {notification.channel === "email" ? "📧" : notification.channel === "sms" ? "📱" : "🔔"}
                        </Box>
                        <Box component="span" sx={{ fontSize: { sm: '0.75rem' }, fontWeight: 500 }}>
                          {notification.subject || "Notification"}
                        </Box>
                        {notification.status === "pending" && (
                          <Badge variant="secondary" sx={{ fontSize: '0.75rem' }}>
                            New
                          </Badge>
                        )}
                        <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
                          {safeRelativeTime(notification.created_at)}
                        </Badge>
                      </Box>
                      <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: 'text.secondary', mb: { sm: 0.75 } }}>
                        {notification.body}
                      </Box>
                      {notification.metadata && (
                        <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          {Object.entries(notification.metadata).map(([key, value]) => (
                            <Box component="span" key={key} sx={{ mr: { sm: 1.5 } }}>
                              <strong>{key}:</strong> {String(value)}
                            </Box>
                          ))}
                        </Box>
                      )}
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      {notification.status === "pending" && (
                        <Button
                          variant="ghost"
                          size="icon"
                          sx={{ height: { sm: 28 }, width: { sm: 28 }, minHeight: { sm: '36px' }, minWidth: { sm: '36px' } }}
                          onClick={() => handleMarkAsRead(notification.id)}
                          aria-label="Mark as read"
                        >
                          <CheckIcon sx={{ height: { sm: 12 }, width: { sm: 12 } }} />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        sx={{ height: { sm: 28 }, width: { sm: 28 }, minHeight: { sm: '36px' }, minWidth: { sm: '36px' } }}
                        onClick={() => handleDelete(notification.id)}
                        aria-label="Delete"
                      >
                        <DeleteIcon sx={{ height: { sm: 12 }, width: { sm: 12 } }} />
                      </Button>
                    </Box>
                  </Box>
                  {index < filteredNotifications.length - 1 && (
                    <Separator sx={{ mt: { sm: 1.5 } }} />
                  )}
                </Box>
              ))}
            </Box>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
