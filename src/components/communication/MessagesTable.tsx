import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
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
import { Eye, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { useAuth } from "@/contexts/AuthContext";

interface MessagesTableProps {
  searchQuery: string;
  messageType: "inbox" | "sent";
}

export default function MessagesTable({
  searchQuery,
  messageType,
}: MessagesTableProps) {
  const { user } = useAuth();

  const { data: messages, isLoading } = useQuery({
    queryKey: ["messages", messageType, searchQuery, user?.id],
    queryFn: async () => {
      let query = supabase
        .from("messages")
        .select(
          "id, tenant_id, sender_id, subject, body, created_at, updated_at"
        )
        .order("created_at", { ascending: false })
        .limit(50);

      if (messageType === "sent") {
        query = query.eq("sender_id", user?.id || "");
      } else {
        // TODO: Implement proper inbox filtering using message_deliveries join or similar
        // query = query.filter("recipient_ids", "cs", `{${user?.id}}`);
      }

      if (searchQuery && searchQuery.trim()) {
        // Sanitize search query to prevent SQL injection
        const { sanitizeSearchQuery } = await import(
          "@/lib/input-sanitization"
        );
        const sanitizedQuery = sanitizeSearchQuery(searchQuery.trim());
        query = query.or(
          `subject.ilike.%${sanitizedQuery}%,body.ilike.%${sanitizedQuery}%`
        );
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });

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

  if (isLoading) {
    return <div className="text-center py-8">Loading messages...</div>;
  }

  return (
    <div className="border rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <Table
          role="table"
          aria-label={`${
            messageType === "sent" ? "Sent" : "Inbox"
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
            {messages?.map((message) => (
              <TableRow
                key={message.id}
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                className={!(message as any).read ? "font-semibold" : ""}
              >
                <TableCell>
                  {messageType === "sent"
                    ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
                      `${
                        (message as any).recipient_ids?.length || 0
                      } recipient(s)`
                    : "System"}
                </TableCell>
                <TableCell className="max-w-md truncate">
                  {message.subject}
                </TableCell>
                <TableCell>
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {getPriorityBadge((message as any).priority)}
                </TableCell>
                <TableCell>
                  {message.created_at
                    ? format(new Date(message.created_at), "PP p")
                    : "-"}
                </TableCell>
                <TableCell>
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {(message as any).read ? (
                    <Badge variant="outline">Read</Badge>
                  ) : (
                    // Default to Read if status unknown to avoid scary Unread
                    <Badge variant="outline">Read</Badge>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="View message"
                    >
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Delete message"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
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
