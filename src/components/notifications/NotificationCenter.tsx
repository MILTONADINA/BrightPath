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
import { useNotifications, useMarkNotificationAsRead, useMarkAllNotificationsAsRead, useDeleteNotification } from "@/hooks/useNotifications";
import { formatDistanceToNow } from "date-fns";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function NotificationCenter() {
  const [filter, setFilter] = useState<string>("all");
  const { data: notifications, isLoading, refetch } = useNotifications(100);
  const markAsRead = useMarkNotificationAsRead();
  const markAllAsRead = useMarkAllNotificationsAsRead();
  const deleteNotification = useDeleteNotification();

  const filteredNotifications = notifications?.filter((notification) => {
    if (filter === "all") return true;
    if (filter === "unread") return notification.status === "pending";
    return notification.channel === filter;
  }) || [];

  const unreadCount = notifications?.filter(n => n.status === "pending").length || 0;

  const notificationTypes = [
    { value: "all", label: "All Notifications" },
    { value: "unread", label: "Unread Only" },
    { value: "payment_due", label: "Payment Due" },
    { value: "assessment_due", label: "Assessments" },
    { value: "attendance_required", label: "Attendance" },
    { value: "announcement", label: "Announcements" },
  ];

  const handleMarkAsRead = async (id: string) => {
    await markAsRead.mutateAsync(id);
  };

  const handleDelete = async (id: string) => {
    await deleteNotification.mutateAsync(id);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 sm:gap-3">
          <CardTitle className="flex items-center gap-2 text-xl sm:text-lg md:text-base">
            <NotificationsIcon className="h-5 w-5 sm:h-4 sm:w-4" />
            Notifications
            {unreadCount > 0 && (
              <Badge variant="destructive" className="ml-2 text-xs">
                {unreadCount}
              </Badge>
            )}
          </CardTitle>
          <div className="flex items-center gap-2 sm:gap-1.5 flex-wrap">
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger className="w-full sm:w-[180px] min-h-[44px] sm:min-h-[40px]">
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
              onClick={() => refetch()}
              disabled={isLoading}
              className="min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] touch-manipulation"
            >
              <RefreshIcon className={`h-4 w-4 sm:h-3 sm:w-3 ${isLoading ? "animate-spin" : ""}`} />
            </Button>
            {unreadCount > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => markAllAsRead.mutate()}
                disabled={markAllAsRead.isPending}
                className="min-h-[44px] sm:min-h-[40px] touch-manipulation"
              >
                <CheckIcon className="h-4 w-4 sm:h-3 sm:w-3 mr-2" />
                <span className="hidden sm:inline">Mark All Read</span>
                <span className="sm:hidden">All Read</span>
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[400px] sm:h-[380px] md:h-[360px]">
          {isLoading ? (
            <div className="flex items-center justify-center h-32">
              <div className="animate-spin rounded-full h-8 w-8 sm:h-6 sm:w-6 border-b-2 border-primary"></div>
            </div>
          ) : filteredNotifications.length === 0 ? (
            <div className="text-center py-8">
              <NotificationsIcon className="h-12 w-12 sm:h-10 sm:w-10 md:h-8 md:w-8 text-muted-foreground mx-auto mb-4 sm:mb-3" />
              <p className="text-muted-foreground text-base sm:text-sm">
                {filter === "unread" ? "No unread notifications" : "No notifications"}
              </p>
            </div>
          ) : (
            <div className="space-y-4 sm:space-y-3">
              {filteredNotifications.map((notification, index) => (
                <div key={notification.id}>
                  <div className={`flex items-start gap-3 sm:gap-2 p-3 sm:p-2.5 rounded-lg transition-colors touch-manipulation ${
                    notification.status === "pending" ? "bg-blue-50 border-l-4 border-blue-500" : "hover:bg-gray-50"
                  }`}>
                    <div className="flex-shrink-0">
                      <Avatar className="h-8 w-8 sm:h-7 sm:w-7">
                        <AvatarFallback className="text-xs sm:text-[10px]">
                          {notification.channel[0].toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 sm:gap-1.5 mb-1 flex-wrap">
                        <span className="text-lg sm:text-base">
                          {notification.channel === "email" ? "📧" : notification.channel === "sms" ? "📱" : "🔔"}
                        </span>
                        <span className="text-sm sm:text-xs font-medium">
                          {notification.subject || "Notification"}
                        </span>
                        {notification.status === "pending" && (
                          <Badge variant="secondary" className="text-xs sm:text-[10px]">
                            New
                          </Badge>
                        )}
                        <Badge variant="outline" className="text-xs sm:text-[10px]">
                          {formatDistanceToNow(new Date(notification.created_at), { addSuffix: true })}
                        </Badge>
                      </div>
                      <p className="text-sm sm:text-xs text-muted-foreground mb-2 sm:mb-1.5">
                        {notification.body}
                      </p>
                      {notification.metadata && (
                        <div className="text-xs sm:text-[10px] text-muted-foreground">
                          {Object.entries(notification.metadata).map(([key, value]) => (
                            <span key={key} className="mr-4 sm:mr-3">
                              <strong>{key}:</strong> {String(value)}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {notification.status === "pending" && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 sm:h-7 sm:w-7 min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] touch-manipulation"
                          onClick={() => handleMarkAsRead(notification.id)}
                        >
                          <CheckIcon className="h-4 w-4 sm:h-3 sm:w-3" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 sm:h-7 sm:w-7 min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] touch-manipulation"
                        onClick={() => handleDelete(notification.id)}
                      >
                        <DeleteIcon className="h-4 w-4 sm:h-3 sm:w-3" />
                      </Button>
                    </div>
                  </div>
                  {index < filteredNotifications.length - 1 && (
                    <Separator className="mt-4 sm:mt-3" />
                  )}
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
