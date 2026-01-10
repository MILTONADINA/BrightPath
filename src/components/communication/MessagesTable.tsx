import { useState, useCallback } from "react";
import { useMessages, type Message } from "@/hooks/useMessages";
import DeleteIcon from "@mui/icons-material/Delete";
import VisibilityIcon from "@mui/icons-material/Visibility";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { format } from "date-fns";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";

interface MessagesTableProps {
  searchQuery: string;
  messageType: "inbox" | "sent";
}

export default function MessagesTable({
  searchQuery,
  messageType,
}: MessagesTableProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const { messages, isLoading, deleteMessage } = useMessages({
    type: messageType,
    search: searchQuery
  });

  const handleViewMessage = useCallback((messageId: string) => {
    navigate(`/messages/${messageId}`);
  }, [navigate]);

  const handleDeleteClick = useCallback((messageId: string) => {
    setPendingDeleteId(messageId);
    setDeleteDialogOpen(true);
  }, []);

  const confirmDelete = useCallback(async () => {
    if (!pendingDeleteId) return;
    
    setIsDeleting(true);
    try {
      await deleteMessage(pendingDeleteId);
    } finally {
      setIsDeleting(false);
      setDeleteDialogOpen(false);
      setPendingDeleteId(null);
    }
  }, [pendingDeleteId, deleteMessage]);

  const cancelDelete = useCallback(() => {
    setDeleteDialogOpen(false);
    setPendingDeleteId(null);
  }, []);

  if (isLoading) {
    return <div className="text-center py-8">Loading messages...</div>;
  }

  const getPriorityBadge = (priority?: string) => {
    const variants: Record<
      string,
      "default" | "secondary" | "destructive" | "outline"
    > = {
      high: "destructive",
      normal: "secondary",
      low: "outline",
    };
    return (
      <Badge variant={variants[priority || "normal"]}>
        {priority || "normal"}
      </Badge>
    );
  };

  // Helper to determine if a message is read
  const isMessageRead = (message: Message) => {
    return message.status === 'read';
  };

  // Get pending delete message for dialog
  const pendingDeleteMessage = messages?.find(m => m.id === pendingDeleteId);

  return (
    <>
      <div className="border rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <Table
            role="table"
            aria-label={`${messageType === "sent" ? "Sent" : "Inbox"} messages list`}
          >
            <TableHeader>
              <TableRow>
                <TableHead>{messageType === "sent" ? "To" : "From"}</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {messages?.map((message) => {
                const isRead = isMessageRead(message);
                // Handle recipients display
                let recipientDisplay = "System";
                if (messageType === "sent") {
                  recipientDisplay = message.recipient_type === 'all' ? 'All Parents' :
                    message.recipient_type === 'class' ? 'Class' :
                      'Recipients';
                }

                return (
                  <TableRow
                    key={message.id}
                    className={!isRead ? "font-semibold" : ""}
                  >
                    <TableCell>
                      {messageType === "sent" ? recipientDisplay :
                        (message.users ? `${message.users.first_name || ''} ${message.users.last_name || ''}` : "System")}
                    </TableCell>
                    <TableCell className="max-w-md truncate">
                      {message.subject}
                    </TableCell>
                    <TableCell>
                      {getPriorityBadge("normal")}
                    </TableCell>
                    <TableCell>
                      {message.created_at
                        ? format(new Date(message.created_at), "PP p")
                        : "-"}
                    </TableCell>
                    <TableCell>
                      {isRead ? (
                        <Badge variant="outline">Read</Badge>
                      ) : (
                        <Badge variant="outline">Unread</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`View message: ${message.subject}`}
                          onClick={() => handleViewMessage(message.id)}
                        >
                          <VisibilityIcon className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete message: ${message.subject}`}
                          onClick={() => handleDeleteClick(message.id)}
                        >
                          <DeleteIcon className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
              {messages?.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="text-center py-8 text-muted-foreground"
                  >
                    No messages found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Message</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete the message{" "}
              <strong>"{pendingDeleteMessage?.subject || "this message"}"</strong>?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={cancelDelete}
              disabled={isDeleting}
              aria-label="Cancel deletion"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? "Deleting..." : "Delete Message"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
