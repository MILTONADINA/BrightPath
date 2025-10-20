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
      <div className="space-y-7 sm:space-y-6 md:space-y-5 lg:space-y-4">
        <div className="flex flex-col items-center justify-center py-16 sm:py-14 md:py-10 lg:py-8 text-center">
          <Bell className="h-24 w-24 sm:h-20 sm:w-20 md:h-16 md:w-16 lg:h-14 lg:w-14 text-muted-foreground mb-6 sm:mb-5 md:mb-4 lg:mb-3" />
          <p className="text-xl sm:text-lg md:text-base lg:text-sm text-muted-foreground mb-3 sm:mb-2.5 md:mb-2">No notifications yet</p>
          <p className="text-lg sm:text-base md:text-sm lg:text-xs text-muted-foreground max-w-[280px] sm:max-w-[260px] md:max-w-[250px]">
            You'll see important updates and messages here
          </p>
        </div>
        <Separator />
        <Button 
          variant="outline" 
          className="w-full text-2xl sm:text-xl md:text-lg lg:text-sm min-h-[60px] sm:min-h-[52px] md:min-h-[44px] lg:min-h-[40px] touch-manipulation"
          onClick={handleViewAll}
        >
          <Send className="mr-3 sm:mr-2.5 md:mr-2 h-7 w-7 sm:h-6 sm:w-6 md:h-5 md:w-5 lg:h-4 lg:w-4" />
          Send New Communication
        </Button>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-7 sm:space-y-6 md:space-y-5 lg:space-y-4">
        <div className="flex items-center justify-between gap-5 sm:gap-4 md:gap-3 lg:gap-2">
          <div className="flex items-center gap-5 sm:gap-4 md:gap-3 lg:gap-2">
            <Badge variant="secondary" className="text-lg sm:text-base md:text-sm lg:text-xs px-4 sm:px-3 md:px-2.5 py-2 sm:py-1.5 md:py-1">{notifications.length} notifications</Badge>
          </div>
          <Button 
            variant="ghost" 
            size="sm"
            className="text-xl sm:text-lg md:text-base lg:text-sm min-h-[52px] sm:min-h-[48px] md:min-h-[40px] lg:min-h-[36px] touch-manipulation"
            onClick={handleViewAll}
          >
            View All
          </Button>
        </div>

        <ScrollArea className="h-[520px] sm:h-[480px] md:h-[420px] lg:h-[400px] pr-5 sm:pr-4">
          <div className="space-y-5 sm:space-y-4 md:space-y-3">
            {notifications.map((notification, index) => (
              <div key={notification.id}>
                <div className="space-y-5 sm:space-y-4 md:space-y-3 lg:space-y-2 p-7 sm:p-6 md:p-5 lg:p-4 rounded-lg hover:bg-muted/50 transition-colors touch-manipulation">
                  <div className="flex items-start justify-between gap-5 sm:gap-4 md:gap-3 lg:gap-2">
                    <div className="flex items-start gap-5 sm:gap-4 md:gap-3 flex-1 min-w-0">
                      <div className={`mt-1 ${getStatusColor(notification.status)}`}>
                        {getIcon(notification.channel)}
                      </div>
                      <div className="flex-1 min-w-0 space-y-3 sm:space-y-2.5 md:space-y-2">
                        <p className="text-xl sm:text-lg md:text-base lg:text-sm font-medium leading-tight">
                          {notification.subject || "Message"}
                        </p>
                        <p className="text-lg sm:text-base md:text-sm lg:text-xs text-muted-foreground line-clamp-2">
                          {notification.body}
                        </p>
                        <div className="flex items-center gap-3 sm:gap-2.5 md:gap-2 flex-wrap">
                          <Badge variant="outline" className="text-base sm:text-sm md:text-xs px-3 sm:px-2.5 md:px-2 py-1.5 sm:py-1 md:py-0.5">
                            {notification.channel.toUpperCase()}
                          </Badge>
                          <span className="text-lg sm:text-base md:text-sm lg:text-xs text-muted-foreground">
                            {formatDistanceToNow(new Date(notification.created_at), { 
                              addSuffix: true 
                            })}
                          </span>
                          {notification.status === "sent" && (
                            <CheckCircle2 className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 lg:h-3 lg:w-3 text-success" />
                          )}
                          {notification.status === "failed" && (
                            <AlertCircle className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 lg:h-3 lg:w-3 text-destructive" />
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                  {notification.status === "sent" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full text-xl sm:text-lg md:text-base lg:text-xs min-h-[56px] sm:min-h-[48px] md:min-h-[40px] lg:min-h-[32px] touch-manipulation"
                      onClick={() => handleReply(notification)}
                    >
                      <Send className="mr-3 sm:mr-2.5 md:mr-2 h-7 w-7 sm:h-6 sm:w-6 md:h-5 md:w-5 lg:h-3 lg:w-3" />
                      Reply
                    </Button>
                  )}
                </div>
                {index < notifications.length - 1 && <Separator className="my-4 sm:my-3 md:my-2" />}
              </div>
            ))}
          </div>
        </ScrollArea>

        <Separator />

        <div className="flex gap-5 sm:gap-4 md:gap-3 lg:gap-2">
          <Button 
            variant="outline" 
            className="flex-1 text-2xl sm:text-xl md:text-lg lg:text-sm min-h-[60px] sm:min-h-[52px] md:min-h-[44px] lg:min-h-[40px] touch-manipulation"
            onClick={handleViewAll}
          >
            <MessageSquare className="mr-3 sm:mr-2.5 md:mr-2 h-7 w-7 sm:h-6 sm:w-6 md:h-5 md:w-5 lg:h-4 lg:w-4" />
            <span className="hidden md:inline">View All Messages</span>
            <span className="md:hidden">All</span>
          </Button>
          <Button 
            className="flex-1 text-2xl sm:text-xl md:text-lg lg:text-sm min-h-[60px] sm:min-h-[52px] md:min-h-[44px] lg:min-h-[40px] touch-manipulation"
            onClick={() => setShowReplyDialog(true)}
          >
            <Send className="mr-3 sm:mr-2.5 md:mr-2 h-7 w-7 sm:h-6 sm:w-6 md:h-5 md:w-5 lg:h-4 lg:w-4" />
            <span className="hidden md:inline">Send New</span>
            <span className="md:hidden">New</span>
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
