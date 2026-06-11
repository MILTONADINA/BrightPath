/**
 * Message Threads list and View Thread dialog for Parent Messages page
 */

import ChatIcon from "@mui/icons-material/Chat";
import { onActivate } from "@/lib/a11y/activate";
import MailIcon from "@mui/icons-material/Mail";
import SendIcon from "@mui/icons-material/Send";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { format } from "date-fns";
import Box from "@mui/material/Box";

export interface MessageThread {
  id: string;
  subject: string;
  body: string;
  priority: string;
  created_at: string;
  sender_id: string;
  recipient_id: string;
  sender_name: string;
  recipient_name: string;
  status: string;
  thread_id?: string;
}

function getPriorityColor(priority: string) {
  switch (priority) {
    case "urgent":
      return "destructive";
    case "high":
      return "default";
    case "normal":
      return "secondary";
    case "low":
      return "outline";
    default:
      return "outline";
  }
}

interface MessageThreadsListProps {
  threads: MessageThread[];
  profileId: string | undefined;
  onSelectThread: (thread: MessageThread) => void;
}

export function MessageThreadsList({ threads, profileId, onSelectThread }: MessageThreadsListProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Message Threads</CardTitle>
        <CardDescription>Your conversation history</CardDescription>
      </CardHeader>
      <CardContent>
        {!threads || threads.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
            <ChatIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
            <p>No messages yet</p>
            <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>Start a conversation by sending a message</Box>
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {threads.map((thread) => (
              <Card
                key={thread.id}
                sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms', '&:hover': { bgcolor: 'action.hover' } }}
                onClick={() => onSelectThread(thread)} role="button" tabIndex={0} onKeyDown={onActivate(() => { onSelectThread(thread) })}>
                <CardContent sx={{ p: 2 }}>
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                        <Box component="p" sx={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{thread.subject}</Box>
                        <Badge variant={getPriorityColor(thread.priority)} sx={{ flexShrink: 0 }}>
                          {thread.priority}
                        </Badge>
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                        {thread.body}
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 1, fontSize: '0.75rem', color: 'text.secondary' }}>
                        <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          {thread.sender_id === profileId ? (
                            <>
                              <SendIcon sx={{ height: 12, width: 12 }} />
                              To: {thread.recipient_name}
                            </>
                          ) : (
                            <>
                              <MailIcon sx={{ height: 12, width: 12 }} />
                              From: {thread.sender_name}
                            </>
                          )}
                        </Box>
                        <span>{format(new Date(thread.created_at), "MMM d, yyyy")}</span>
                      </Box>
                    </Box>
                    <Badge variant="outline" sx={{ flexShrink: 0 }}>
                      {thread.status}
                    </Badge>
                  </Box>
                </CardContent>
              </Card>
            ))}
          </Box>
        )}
      </CardContent>
    </Card>
  );
}

interface ViewThreadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  thread: MessageThread | null;
  profileId: string | undefined;
}

export function ViewThreadDialog({ open, onOpenChange, thread, profileId }: ViewThreadDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>{thread?.subject}</DialogTitle>
          <DialogDescription>
            {thread && (
              <>
                {thread.sender_id === profileId
                  ? `To: ${thread.recipient_name}`
                  : `From: ${thread.sender_name}`}
                {" • "}
                {thread.created_at && format(new Date(thread.created_at), "MMM d, yyyy 'at' h:mm a")}
              </>
            )}
          </DialogDescription>
        </DialogHeader>
        {thread && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Badge variant={getPriorityColor(thread.priority)}>
                {thread.priority}
              </Badge>
              <Badge variant="outline">{thread.status}</Badge>
            </Box>
            <Box sx={{ p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}>
              <Box component="p" sx={{ whiteSpace: 'pre-wrap' }}>{thread.body}</Box>
            </Box>
          </Box>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
