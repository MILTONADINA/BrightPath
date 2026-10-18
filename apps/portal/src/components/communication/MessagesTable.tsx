import { useState, useCallback } from "react";
import { useMessages, type Message } from "@/hooks/useMessages";
import Box from "@mui/material/Box";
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
import { ErrorState } from "@/components/shared/ErrorState";

interface MessagesTableProps {
  searchQuery: string;
  messageType: "inbox" | "sent";
}

export default function MessagesTable({
  searchQuery,
  messageType,
}: MessagesTableProps) {
  useAuth();
  const navigate = useNavigate();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const {
    messages,
    isLoading,
    deleteMessage,
    page,
    total,
    hasMore,
    nextPage,
    previousPage,
    error,
    refetch,
  } = useMessages({
    type: messageType,
    search: searchQuery
  });

  const handleViewMessage = useCallback((messageId: string) => {
    void navigate(`/messages/${messageId}`); // void: navigate does not reject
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
    } catch {
      // useMessages' delete mutation onError already reports the failure via toast.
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
    return <Box sx={{ textAlign: 'center', py: 4 }}>Loading messages...</Box>;
  }

  // INV-TRUTH-001: an inbox/sent read outage is not a genuine empty message
  // table; surface the shared query's failure and let the viewer retry it.
  if (error) return <ErrorState error={error} retry={() => { void refetch(); }} />;

  // Helper to determine if a message is read
  const isMessageRead = (message: Message) => {
    return message.is_read;
  };

  const displayName = (person: Message['sender'] | Message['recipient']) =>
    person
      ? `${person.first_name || ''} ${person.last_name || ''}`.trim() || 'Unknown'
      : 'Unknown';

  const recipientDisplay = (message: Message) => {
    if (message.recipients.length === 0) return 'No recipients';
    if (message.recipients.length === 1) return displayName(message.recipients[0]);
    return `${displayName(message.recipients[0])} +${message.recipients.length - 1}`;
  };

  // Get pending delete message for dialog
  const pendingDeleteMessage = messages?.find(m => m.id === pendingDeleteId);

  return (
    <>
      <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
        <Box sx={{ overflowX: 'auto' }}>
          <Table
            role="table"
            aria-label={`${messageType === "sent" ? "Sent" : "Inbox"} messages list`}
          >
            <TableHeader>
              <TableRow>
                <TableHead>{messageType === "sent" ? "To" : "From"}</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {messages?.map((message) => {
                const isRead = isMessageRead(message);
                return (
                  <TableRow
                    key={message.id}
                    sx={!isRead ? { fontWeight: 600 } : {}}
                  >
                    <TableCell>
                      {messageType === "sent"
                        ? recipientDisplay(message)
                        : displayName(message.sender)}
                    </TableCell>
                    <TableCell sx={{ maxWidth: 'md', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {message.subject}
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
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`View message: ${message.subject}`}
                          onClick={() => handleViewMessage(message.id)}
                        >
                          <VisibilityIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete message: ${message.subject}`}
                          onClick={() => handleDeleteClick(message.id)}
                        >
                          <DeleteIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                        </Button>
                      </Box>
                    </TableCell>
                  </TableRow>
                );
              })}
              {messages?.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}
                  >
                    No messages found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Box>
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 2 }}>
        <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
          Page {page} · {total} message{total === 1 ? '' : 's'}
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            variant="outline"
            size="sm"
            aria-label="Previous messages page"
            disabled={page <= 1}
            onClick={previousPage}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            aria-label="Next messages page"
            disabled={!hasMore}
            onClick={nextPage}
          >
            Next
          </Button>
        </Box>
      </Box>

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
              onClick={() => { void confirmDelete(); }}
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
