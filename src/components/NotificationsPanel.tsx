import { useState } from "react";
import ChatIcon from "@mui/icons-material/Chat";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import MailIcon from "@mui/icons-material/Mail";
import NotificationsIcon from "@mui/icons-material/Notifications";
import SendIcon from "@mui/icons-material/Send";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { formatDistanceToNow } from "date-fns";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { CreateCommunicationDialog } from "@/components/communication/CommunicationDialog";

interface Notification {
  id: string;
  title: string; // actual DB column (was 'subject' in code)
  message: string | null; // actual DB column (was 'body' in code)
  type: string | null; // actual DB column (was 'channel' in code)
  is_read: boolean | null; // actual DB column (was 'status' in code)
  link: string | null;
  created_at: string | null;
  tenant_id: string;
  user_id: string | null;
}

export function NotificationsPanel() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [showReplyDialog, setShowReplyDialog] = useState(false);
  const [replyTo, setReplyTo] = useState<Notification | null>(null);

  const { data: notifications, isLoading } = useQuery({
    queryKey: ["notifications", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return [];

      const { data, error } = await supabase
        .from("notifications")
        .select(
          "id, title, message, type, is_read, link, created_at, tenant_id, user_id"
        )
        .eq("user_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(20);

      if (error) throw error;
      return (data || []) as Notification[];
    },
    enabled: !!profile?.id,
  });

  const getIcon = (notificationType: string | null) => {
    switch (notificationType) {
      case "sms":
        return <ChatIcon className="h-4 w-4" />;
      case "email":
        return <MailIcon className="h-4 w-4" />;
      case "whatsapp":
        return <ChatIcon className="h-4 w-4" />;
      default:
        return <NotificationsIcon className="h-4 w-4" />;
    }
  };

  const getReadStatusColor = (isRead: boolean | null) => {
    return isRead ? "text-muted-foreground" : "text-primary";
  };

  const handleReply = (notification: Notification) => {
    setReplyTo(notification);
    setShowReplyDialog(true);
  };

  const handleViewAll = () => {
    navigate("/communication");
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12 sm:py-10 md:py-8 lg:py-6">
        <div className="animate-spin rounded-full h-12 w-12 sm:h-10 sm:w-10 md:h-8 md:w-8 lg:h-6 lg:w-6 border-b-2 border-primary" />
      </div>
    );
  }

  if (!notifications || notifications.length === 0) {
    return (
      <div className="space-y-8 sm:space-y-7 md:space-y-6 lg:space-y-5">
        <div className="flex flex-col items-center justify-center py-20 sm:py-16 md:py-14 lg:py-10 text-center">
          <NotificationsIcon className="h-28 w-28 sm:h-24 sm:w-24 md:h-20 md:w-20 lg:h-16 lg:w-16 text-muted-foreground mb-7 sm:mb-6 md:mb-5 lg:mb-4" />
          <p className="text-2xl sm:text-xl md:text-lg lg:text-base text-muted-foreground mb-4 sm:mb-3 md:mb-2.5 lg:mb-2">
            No notifications yet
          </p>
          <p className="text-xl sm:text-lg md:text-base lg:text-sm text-muted-foreground max-w-[300px] sm:max-w-[280px] md:max-w-[260px]">
            You'll see important updates and messages here
          </p>
        </div>
        <Separator />
        <Button
          variant="outline"
          className="w-full text-2xl sm:text-xl md:text-lg lg:text-base min-h-[68px] sm:min-h-[60px] md:min-h-[52px] lg:min-h-[44px] touch-manipulation"
          onClick={handleViewAll}
        >
          <SendIcon className="mr-4 sm:mr-3 md:mr-2.5 lg:mr-2 h-8 w-8 sm:h-7 sm:w-7 md:h-6 md:w-6 lg:h-5 lg:w-5" />
          Send New Communication
        </Button>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-8 sm:space-y-7 md:space-y-6 lg:space-y-5">
        <div className="flex items-center justify-between gap-6 sm:gap-5 md:gap-4 lg:gap-3">
          <div className="flex items-center gap-6 sm:gap-5 md:gap-4 lg:gap-3">
            <Badge
              variant="secondary"
              className="text-xl sm:text-lg md:text-base lg:text-sm px-5 sm:px-4 md:px-3 lg:px-2.5 py-2.5 sm:py-2 md:py-1.5 lg:py-1"
            >
              {notifications.length} notifications
            </Badge>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="text-2xl sm:text-xl md:text-lg lg:text-base min-h-[60px] sm:min-h-[52px] md:min-h-[48px] lg:min-h-[40px] touch-manipulation"
            onClick={handleViewAll}
          >
            View All
          </Button>
        </div>

        <ScrollArea className="h-[560px] sm:h-[520px] md:h-[480px] lg:h-[420px] pr-6 sm:pr-5 md:pr-4">
          <div className="space-y-6 sm:space-y-5 md:space-y-4 lg:space-y-3">
            {notifications.map((notification, index) => (
              <div key={notification.id}>
                <div className="space-y-6 sm:space-y-5 md:space-y-4 lg:space-y-3 p-8 sm:p-7 md:p-6 lg:p-5 rounded-lg hover:bg-muted/50 transition-colors touch-manipulation">
                  <div className="flex items-start justify-between gap-6 sm:gap-5 md:gap-4 lg:gap-3">
                    <div className="flex items-start gap-6 sm:gap-5 md:gap-4 lg:gap-3 flex-1 min-w-0">
                      <div
                        className={`mt-1 ${getReadStatusColor(
                          notification.is_read
                        )}`}
                      >
                        {getIcon(notification.type)}
                      </div>
                      <div className="flex-1 min-w-0 space-y-4 sm:space-y-3 md:space-y-2.5 lg:space-y-2">
                        <p className="text-2xl sm:text-xl md:text-lg lg:text-base font-medium leading-tight">
                          {notification.title || "Message"}
                        </p>
                        <p className="text-xl sm:text-lg md:text-base lg:text-sm text-muted-foreground line-clamp-2">
                          {notification.message}
                        </p>
                        <div className="flex items-center gap-4 sm:gap-3 md:gap-2.5 lg:gap-2 flex-wrap">
                          <Badge
                            variant="outline"
                            className="text-lg sm:text-base md:text-sm lg:text-xs px-4 sm:px-3 md:px-2.5 lg:px-2 py-2 sm:py-1.5 md:py-1 lg:py-0.5"
                          >
                            {(notification.type || "INFO").toUpperCase()}
                          </Badge>
                          <span className="text-xl sm:text-lg md:text-base lg:text-sm text-muted-foreground">
                            {notification.created_at &&
                              formatDistanceToNow(
                                new Date(notification.created_at),
                                {
                                  addSuffix: true,
                                }
                              )}
                          </span>
                          {notification.is_read && (
                            <CheckCircleIcon className="h-7 w-7 sm:h-6 sm:w-6 md:h-5 md:w-5 lg:h-4 lg:w-4 text-success" />
                          )}
                          {!notification.is_read && (
                            <Badge variant="secondary" className="text-xs">
                              New
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                  {notification.link && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full text-2xl sm:text-xl md:text-lg lg:text-base min-h-[64px] sm:min-h-[56px] md:min-h-[48px] lg:min-h-[40px] touch-manipulation"
                      onClick={() => handleReply(notification)}
                    >
                      <SendIcon className="mr-4 sm:mr-3 md:mr-2.5 lg:mr-2 h-8 w-8 sm:h-7 sm:w-7 md:h-6 md:w-6 lg:h-5 lg:w-5" />
                      Reply
                    </Button>
                  )}
                </div>
                {index < notifications.length - 1 && (
                  <Separator className="my-5 sm:my-4 md:my-3 lg:my-2" />
                )}
              </div>
            ))}
          </div>
        </ScrollArea>

        <Separator />

        <div className="flex gap-6 sm:gap-5 md:gap-4 lg:gap-3">
          <Button
            variant="outline"
            className="flex-1 text-2xl sm:text-xl md:text-lg lg:text-base min-h-[68px] sm:min-h-[60px] md:min-h-[52px] lg:min-h-[44px] touch-manipulation"
            onClick={handleViewAll}
          >
            <ChatIcon className="mr-4 sm:mr-3 md:mr-2.5 lg:mr-2 h-8 w-8 sm:h-7 sm:w-7 md:h-6 md:w-6 lg:h-5 lg:w-5" />
            <span className="hidden md:inline">View All Messages</span>
            <span className="md:hidden">All</span>
          </Button>
          <Button
            className="flex-1 text-2xl sm:text-xl md:text-lg lg:text-base min-h-[68px] sm:min-h-[60px] md:min-h-[52px] lg:min-h-[44px] touch-manipulation"
            onClick={() => setShowReplyDialog(true)}
          >
            <SendIcon className="mr-4 sm:mr-3 md:mr-2.5 lg:mr-2 h-8 w-8 sm:h-7 sm:w-7 md:h-6 md:w-6 lg:h-5 lg:w-5" />
            <span className="hidden md:inline">Send New</span>
            <span className="md:hidden">New</span>
          </Button>
        </div>
      </div>

      <CreateCommunicationDialog
        open={showReplyDialog}
        onOpenChange={setShowReplyDialog}
        initialMessage={
          replyTo
            ? { parentId: replyTo.id, subject: `Re: ${replyTo.title}` }
            : undefined
        }
      />
    </>
  );
}
