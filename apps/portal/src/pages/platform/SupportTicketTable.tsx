/**
 * Support Tickets - Ticket Table
 */

import ReplyIcon from "@mui/icons-material/Reply";
import SupportAgentIcon from "@mui/icons-material/SupportAgent";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatDistanceToNow } from "date-fns";
import Box from "@mui/material/Box";

interface SupportTicket {
  id: string;
  subject: string;
  message: string;
  status: "open" | "in_progress" | "resolved" | "closed";
  priority: "low" | "medium" | "high" | "urgent";
  tenant_name: string;
  created_at: string;
}

interface SupportTicketTableProps {
  tickets: SupportTicket[] | undefined;
  onReply: (ticket: SupportTicket) => void;
  onStatusUpdate: (ticketId: string, status: SupportTicket["status"]) => void;
}

const getPriorityColor = (priority: string): "default" | "secondary" | "destructive" | "outline" | "success" | "warning" => {
  switch (priority) {
    case "urgent": return "destructive";
    case "high": return "warning";
    case "medium": return "warning";
    default: return "outline";
  }
};

const getStatusColor = (status: string): "default" | "secondary" | "destructive" | "outline" | "success" | "warning" => {
  switch (status) {
    case "open": return "secondary";
    case "in_progress": return "warning";
    case "resolved": return "success";
    default: return "outline";
  }
};

export function SupportTicketTable({ tickets, onReply, onStatusUpdate }: SupportTicketTableProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Tickets</CardTitle>
      </CardHeader>
      <CardContent>
        {tickets && tickets.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Subject</TableHead>
                <TableHead>Tenant</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tickets.map((ticket) => (
                <TableRow key={ticket.id}>
                  <TableCell>
                    <div>
                      <Box sx={{ fontWeight: 500 }}>{ticket.subject}</Box>
                      <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '200px' }}>
                        {ticket.message}
                      </Box>
                    </div>
                  </TableCell>
                  <TableCell>{ticket.tenant_name}</TableCell>
                  <TableCell>
                    <Badge variant={getPriorityColor(ticket.priority)}>
                      {ticket.priority}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={getStatusColor(ticket.status)}>
                      {ticket.status.replace("_", " ")}
                    </Badge>
                  </TableCell>
                  <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {formatDistanceToNow(new Date(ticket.created_at), { addSuffix: true })}
                  </TableCell>
                  <TableCell sx={{ textAlign: 'right' }}>
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onReply(ticket)}
                      >
                        <ReplyIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                        Reply
                      </Button>
                      <Select
                        value={ticket.status}
                        onValueChange={(v) =>
                          onStatusUpdate(ticket.id, v as SupportTicket["status"])
                        }
                      >
                        <SelectTrigger sx={{ width: 112, height: 32 }}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="open">Open</SelectItem>
                          <SelectItem value="in_progress">In Progress</SelectItem>
                          <SelectItem value="resolved">Resolved</SelectItem>
                          <SelectItem value="closed">Closed</SelectItem>
                        </SelectContent>
                      </Select>
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
            <SupportAgentIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
            <p>No tickets in this category</p>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
