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
import { fetchNotifications } from "@/lib/api/notifications";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { CreateCommunicationDialog } from "@/components/communication/CommunicationDialog";
import { ErrorState } from "@/components/shared/ErrorState";
import { Box } from "@mui/material";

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

  const { data: notifications, isLoading, error, refetch } = useQuery({
    queryKey: ["notifications", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return [];

      const data = await fetchNotifications(undefined, 20);
      return (data || []).map((n) => ({
        id: n.id,
        title: n.title,
        message: n.message,
        type: n.type,
        is_read: n.is_read,
        link: n.action_url || null,
        created_at: n.created_at,
        tenant_id: n.tenant_id,
        user_id: n.user_id,
      })) as Notification[];
    },
    enabled: !!profile?.id,
  });
  const notificationList = notifications ?? [];

  const getIcon = (notificationType: string | null) => {
    switch (notificationType) {
      case "sms":
        return <ChatIcon sx={{ height: 16, width: 16 }} />;
      case "email":
        return <MailIcon sx={{ height: 16, width: 16 }} />;
      case "whatsapp":
        return <ChatIcon sx={{ height: 16, width: 16 }} />;
      default:
        return <NotificationsIcon sx={{ height: 16, width: 16 }} />;
    }
  };

  const handleReply = (notification: Notification) => {
    setReplyTo(notification);
    setShowReplyDialog(true);
  };

  const handleViewAll = () => {
    void navigate("/communication"); // navigate result is handled by the router
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: { xs: 6, lg: 3 } }}>
        <Box sx={{ animation: 'spin 1s linear infinite', borderRadius: '9999px', height: { xs: '48px', lg: 24 }, width: { xs: '48px', lg: 24 }, borderBottom: '2px solid', borderColor: 'primary.main' }}/>
      </Box>
    );
  }

  if (error) {
    return (
      <ErrorState
        error={error}
        title="Notifications unavailable"
        message="We couldn't load your notifications. No empty state is being shown because the notification inventory is unknown."
        retry={() => void refetch()}
      />
    );
  }

  if (notifications?.length === 0) {
    return (
      <Box sx={{ display: { xs: 'flex', lg: 'flex' }, flexDirection: { xs: 'column', lg: 'column' }, gap: { xs: 4, lg: 2.5 } }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: { xs: 10, lg: 5 }, textAlign: 'center' }}>
          <NotificationsIcon sx={{ height: { lg: 64 }, width: { lg: 64 }, color: 'text.secondary', mb: { lg: 2 } }} />
          <Box component="p" sx={{ fontSize: { lg: '1rem' }, color: 'text.secondary', mb: { lg: 1 } }}>
            No notifications yet
          </Box>
          <Box component="p" sx={{ fontSize: { lg: '0.875rem' }, color: 'text.secondary', maxWidth: { md: '260px' } }}>
            You'll see important updates and messages here
          </Box>
        </Box>
        <Separator />
        <Button
          variant="outline"
          sx={{ width: '100%', fontSize: { lg: '1rem' }, minHeight: { md: '52px' } }}
          onClick={handleViewAll}
        >
          <SendIcon sx={{ mr: { lg: 1 }, height: { lg: 20 }, width: { lg: 20 } }} />
          Send New Communication
        </Button>
      </Box>
    );
  }

  return (
    <>
      <Box sx={{ display: { xs: 'flex', lg: 'flex' }, flexDirection: { xs: 'column', lg: 'column' }, gap: { xs: 4, lg: 2.5 } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: { xs: 3, lg: 1.5 } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 3, lg: 1.5 } }}>
            <Badge
              variant="secondary"
              sx={{ fontSize: { lg: '0.875rem' }, px: { lg: 1.25 }, py: { lg: 0.5 } }}
            >
              {notificationList.length} notifications
            </Badge>
          </Box>
          <Button
            variant="ghost"
            size="sm"
            sx={{ fontSize: { lg: '1rem' }, minHeight: { lg: '40px' } }}
            onClick={handleViewAll}
          >
            View All
          </Button>
        </Box>

        <ScrollArea sx={{ height: { lg: '420px' }, pr: { md: 2 } }}>
          <Box sx={{ display: { xs: 'flex', lg: 'flex' }, flexDirection: { xs: 'column', lg: 'column' }, gap: { xs: 3, lg: 1.5 } }}>
            {notificationList.map((notification, index) => (
              <div key={notification.id}>
                <Box sx={{ display: { xs: 'flex', lg: 'flex' }, flexDirection: { xs: 'column', lg: 'column' }, gap: { xs: 3, lg: 1.5 }, p: { xs: 4, lg: 2.5 }, transition: 'color 150ms, background-color 150ms', '&:hover': { bgcolor: 'action.hover' }, borderRadius: '8px' }}>
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: { xs: 3, lg: 1.5 } }}>
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: { xs: 3, lg: 1.5 }, flex: 1, minWidth: 0 }}>
                      <Box
                        sx={{ mt: '4px', color: notification.is_read ? 'text.secondary' : 'primary.main' }}
                      >
                        {getIcon(notification.type)}
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0, display: { xs: 'flex', lg: 'flex' }, flexDirection: { xs: 'column', lg: 'column' }, gap: { xs: 2, lg: 1 } }}>
                        <Box component="p" sx={{ fontSize: { lg: '1rem' }, fontWeight: 500, lineHeight: 1.25 }}>
                          {notification.title || "Message"}
                        </Box>
                        <Box component="p" sx={{ fontSize: { lg: '0.875rem' }, color: 'text.secondary', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                          {notification.message}
                        </Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 2, lg: 1 }, flexWrap: 'wrap' }}>
                          <Badge
                            variant="outline"
                            sx={{ fontSize: { lg: '0.75rem' }, px: { lg: 1 }, py: { lg: 0.25 } }}
                          >
                            {(notification.type || "INFO").toUpperCase()}
                          </Badge>
                          <Box component="span" sx={{ fontSize: { lg: '0.875rem' }, color: 'text.secondary' }}>
                            {notification.created_at &&
                              formatDistanceToNow(
                                new Date(notification.created_at),
                                {
                                  addSuffix: true,
                                }
                              )}
                          </Box>
                          {notification.is_read && (
                            <CheckCircleIcon sx={{ height: { lg: 16 }, width: { lg: 16 }, color: 'success.main' }} />
                          )}
                          {!notification.is_read && (
                            <Badge variant="secondary" sx={{ fontSize: '0.75rem' }}>
                              New
                            </Badge>
                          )}
                        </Box>
                      </Box>
                    </Box>
                  </Box>
                  {notification.link && (
                    <Button
                      variant="ghost"
                      size="sm"
                      sx={{ width: '100%', fontSize: { lg: '1rem' }, minHeight: { lg: '40px' } }}
                      onClick={() => handleReply(notification)}
                    >
                      <SendIcon sx={{ mr: { lg: 1 }, height: { lg: 20 }, width: { lg: 20 } }} />
                      Reply
                    </Button>
                  )}
                </Box>
                {index < notificationList.length - 1 && (
                  <Separator sx={{ my: { lg: 1 } }} />
                )}
              </div>
            ))}
          </Box>
        </ScrollArea>

        <Separator />

        <Box sx={{ display: 'flex', gap: { xs: 3, lg: 1.5 } }}>
          <Button
            variant="outline"
            sx={{ flex: 1, fontSize: { lg: '1rem' }, minHeight: { md: '52px' } }}
            onClick={handleViewAll}
          >
            <ChatIcon sx={{ mr: { lg: 1 }, height: { lg: 20 }, width: { lg: 20 } }} />
            <Box component="span" sx={{ display: { md: 'inline' } }}>View All Messages</Box>
            <Box component="span" sx={{ display: { md: 'none' } }}>All</Box>
          </Button>
          <Button
            sx={{ flex: 1, fontSize: { lg: '1rem' }, minHeight: { md: '52px' } }}
            onClick={() => setShowReplyDialog(true)}
          >
            <SendIcon sx={{ mr: { lg: 1 }, height: { lg: 20 }, width: { lg: 20 } }} />
            <Box component="span" sx={{ display: { md: 'inline' } }}>Send New</Box>
            <Box component="span" sx={{ display: { md: 'none' } }}>New</Box>
          </Button>
        </Box>
      </Box>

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
