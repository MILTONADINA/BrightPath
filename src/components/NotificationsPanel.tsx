import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Bell, Mail, MessageSquare, AlertCircle, CheckCircle2, Send } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { CreateCommunicationDialog } from "@/components/communication/CommunicationDialog";

interface Notification {
  id: string;
  subject: string;
  body: string;
  channel: string;
  status: string;
  created_at: string;
  metadata: any;
}

export function NotificationsPanel() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [selectedNotification, setSelectedNotification] = useState<Notification | null>(null);
  const [showReplyDialog, setShowReplyDialog] = useState(false);

  const { data: notifications, isLoading } = useQuery({
    queryKey: ["notifications", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return [];

      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .eq("recipient_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(20);

      if (error) throw error;
      return (data || []) as Notification[];
    },
    enabled: !!profile?.id,
  });

  const getIcon = (channel: string) => {
    switch (channel) {
      case "sms":
        return <MessageSquare className="h-4 w-4" />;
      case "email":
        return <Mail className="h-4 w-4" />;
      case "whatsapp":
        return <MessageSquare className="h-4 w-4" />;
      default:
        return <Bell className="h-4 w-4" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "sent":
        return "text-success";
      case "failed":
        return "text-destructive";
      case "pending":
        return "text-warning";
      default:
        return "text-muted-foreground";
    }
  };

  const handleReply = (notification: Notification) => {
    setSelectedNotification(notification);
    setShowReplyDialog(true);
  };

  const handleViewAll = () => {
    navigate("/communication");
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (!notifications || notifications.length === 0) {
    return (
      <div className="space-y-6 sm:space-y-4">
        <div className="flex flex-col items-center justify-center py-12 sm:py-8 text-center">
          <Bell className="h-20 w-20 sm:h-14 sm:w-14 text-muted-foreground mb-5 sm:mb-3" />
          <p className="text-lg sm:text-sm text-muted-foreground mb-2.5 sm:mb-2">No notifications yet</p>
          <p className="text-base sm:text-xs text-muted-foreground max-w-[250px]">
            You'll see important updates and messages here
          </p>
        </div>
        <Separator />
        <Button 
          variant="outline" 
          className="w-full text-xl sm:text-sm min-h-[52px] sm:min-h-[40px] touch-manipulation"
          onClick={handleViewAll}
        >
          <Send className="mr-2.5 sm:mr-2 h-6 w-6 sm:h-4 sm:w-4" />
          Send New Communication
        </Button>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6 sm:space-y-4">
        <div className="flex items-center justify-between gap-4 sm:gap-2">
          <div className="flex items-center gap-4 sm:gap-2">
            <Badge variant="secondary" className="text-base sm:text-xs px-3 sm:px-2.5 py-1.5 sm:py-1">{notifications.length} notifications</Badge>
          </div>
          <Button 
            variant="ghost" 
            size="sm"
            className="text-lg sm:text-sm min-h-[44px] sm:min-h-[36px] touch-manipulation"
            onClick={handleViewAll}
          >
            View All
          </Button>
        </div>

        <ScrollArea className="h-[480px] sm:h-[400px] pr-4 sm:pr-4">
          <div className="space-y-4 sm:space-y-3">
            {notifications.map((notification, index) => (
              <div key={notification.id}>
                <div className="space-y-4 sm:space-y-2 p-6 sm:p-4 rounded-lg hover:bg-muted/50 transition-colors touch-manipulation">
                  <div className="flex items-start justify-between gap-4 sm:gap-2">
                    <div className="flex items-start gap-4 sm:gap-3 flex-1 min-w-0">
                      <div className={`mt-1 ${getStatusColor(notification.status)}`}>
                        {getIcon(notification.channel)}
                      </div>
                      <div className="flex-1 min-w-0 space-y-2.5 sm:space-y-2">
                        <p className="text-lg sm:text-sm font-medium leading-tight">
                          {notification.subject || "Message"}
                        </p>
                        <p className="text-base sm:text-xs text-muted-foreground line-clamp-2">
                          {notification.body}
                        </p>
                        <div className="flex items-center gap-2.5 sm:gap-2 flex-wrap">
                          <Badge variant="outline" className="text-sm sm:text-xs px-2.5 sm:px-2 py-1 sm:py-0.5">
                            {notification.channel.toUpperCase()}
                          </Badge>
                          <span className="text-base sm:text-xs text-muted-foreground">
                            {formatDistanceToNow(new Date(notification.created_at), { 
                              addSuffix: true 
                            })}
                          </span>
                          {notification.status === "sent" && (
                            <CheckCircle2 className="h-5 w-5 sm:h-3 sm:w-3 text-success" />
                          )}
                          {notification.status === "failed" && (
                            <AlertCircle className="h-5 w-5 sm:h-3 sm:w-3 text-destructive" />
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                  {notification.status === "sent" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full text-lg sm:text-xs min-h-[48px] sm:min-h-[32px] touch-manipulation"
                      onClick={() => handleReply(notification)}
                    >
                      <Send className="mr-2.5 sm:mr-2 h-6 w-6 sm:h-3 sm:w-3" />
                      Reply
                    </Button>
                  )}
                </div>
                {index < notifications.length - 1 && <Separator className="my-3 sm:my-2" />}
              </div>
            ))}
          </div>
        </ScrollArea>

        <Separator />

        <div className="flex gap-4 sm:gap-2">
          <Button 
            variant="outline" 
            className="flex-1 text-xl sm:text-sm min-h-[52px] sm:min-h-[40px] touch-manipulation"
            onClick={handleViewAll}
          >
            <MessageSquare className="mr-2.5 sm:mr-2 h-6 w-6 sm:h-4 sm:w-4" />
            <span className="hidden sm:inline">View All Messages</span>
            <span className="sm:hidden">All</span>
          </Button>
          <Button 
            className="flex-1 text-xl sm:text-sm min-h-[52px] sm:min-h-[40px] touch-manipulation"
            onClick={() => setShowReplyDialog(true)}
          >
            <Send className="mr-2.5 sm:mr-2 h-6 w-6 sm:h-4 sm:w-4" />
            <span className="hidden sm:inline">Send New</span>
            <span className="sm:hidden">New</span>
          </Button>
        </div>
      </div>

      <CreateCommunicationDialog
        open={showReplyDialog}
        onOpenChange={setShowReplyDialog}
      />
    </>
  );
}
