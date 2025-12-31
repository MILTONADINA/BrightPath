import { useMessages, type Message } from "@/hooks/use-messages";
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

  const { messages, isLoading, deleteMessage } = useMessages({
    type: messageType,
    search: searchQuery
  });

  const handleViewMessage = (messageId: string) => {
    navigate(`/messages/${messageId}`);
  };

  const handleDeleteMessage = (messageId: string) => {
    if (!confirm("Are you sure you want to delete this message?")) return;
    deleteMessage(messageId);
  };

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
  // Backend returns 'status', frontend expects boolean 'read'
  const isMessageRead = (message: Message) => {
    return message.status === 'read';
  };

  return (
    <div className="border rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <Table
          role="table"
          aria-label={`${messageType === "sent" ? "Sent" : "Inbox"
            } messages list`}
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
                // Try to determine recipient count from 'recipients' string or just show generic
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
                    {getPriorityBadge(/* Priority not supported yet */ "normal")}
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
                        aria-label="View message"
                        onClick={() => handleViewMessage(message.id)}
                      >
                        <VisibilityIcon className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Delete message"
                        onClick={() => handleDeleteMessage(message.id)}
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
  );
}
