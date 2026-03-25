/**
 * Support Tickets Dashboard
 * Platform Admin - View and manage support tickets from tenants
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";
import SupportAgentIcon from "@mui/icons-material/SupportAgent";
import EmailIcon from "@mui/icons-material/Email";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import ReplyIcon from "@mui/icons-material/Reply";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import { formatDistanceToNow } from "date-fns";
import {
  usePlatformSettingsValue,
  useSavePlatformSettingsArrayItem,
} from "@/hooks/usePlatformSettings";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface SupportTicket {
  id: string;
  subject: string;
  message: string;
  status: "open" | "in_progress" | "resolved" | "closed";
  priority: "low" | "medium" | "high" | "urgent";
  tenant_id: string;
  tenant_name: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  responses: Array<{
    message: string;
    created_at: string;
    is_admin: boolean;
  }>;
}

const DEFAULT_TICKETS: SupportTicket[] = [
  {
    id: "ticket-1",
    subject: "Unable to generate report cards",
    message: "When I try to generate report cards for Form 3, the system shows an error.",
    status: "open",
    priority: "high",
    tenant_id: "demo-1",
    tenant_name: "Demo Primary School",
    created_by: "Principal John",
    created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    updated_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    responses: [],
  },
  {
    id: "ticket-2",
    subject: "Request for SMS credits",
    message: "We need more SMS credits for parent notifications this term.",
    status: "in_progress",
    priority: "medium",
    tenant_id: "demo-2",
    tenant_name: "Springfield High",
    created_by: "Admin Mary",
    created_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    updated_at: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
    responses: [
      { message: "We're processing your request.", created_at: new Date().toISOString(), is_admin: true },
    ],
  },
  {
    id: "ticket-3",
    subject: "Feature request: Bulk student upload",
    message: "Can we have the ability to upload students via Excel?",
    status: "resolved",
    priority: "low",
    tenant_id: "demo-3",
    tenant_name: "Nairobi Academy",
    created_by: "IT Admin",
    created_at: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    updated_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    responses: [
      { message: "This feature is now available!", created_at: new Date().toISOString(), is_admin: true },
    ],
  },
];

const QUICK_RESPONSES = [
  "Thank you for contacting support. We're looking into this issue and will get back to you shortly.",
  "We've identified the issue and are working on a fix. Expected resolution within 24 hours.",
  "This has been resolved. Please let us know if you experience any further issues.",
  "Could you please provide more details about the issue? Screenshots would be helpful.",
  "This appears to be a configuration issue. Please check your settings under Admin > Configuration.",
];

export default function SupportTicketsDashboard() {
  const { t } = useTranslation('pages');
  const { toast, error: toastError } = useToast();

  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [replyDialogOpen, setReplyDialogOpen] = useState(false);
  const [replyMessage, setReplyMessage] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Use hooks instead of inline Supabase calls
  const { data: tickets, isLoading, error: ticketsError } = usePlatformSettingsValue<SupportTicket[]>("support_tickets");
  const saveMutation = useSavePlatformSettingsArrayItem<SupportTicket>();

  const ticketsList = tickets || DEFAULT_TICKETS;

  const handleReply = (ticketId: string, message: string) => {
    const ticket = ticketsList.find(t => t.id === ticketId);
    if (ticket) {
      const updatedTicket: SupportTicket = {
        ...ticket,
        status: "in_progress",
        updated_at: new Date().toISOString(),
        responses: [...ticket.responses, { message, created_at: new Date().toISOString(), is_admin: true }],
      };
      saveMutation.mutate({
        key: "support_tickets",
        existingItems: ticketsList,
        item: updatedTicket,
      }, {
        onSuccess: () => {
          toast({ title: "Reply sent" });
          setReplyDialogOpen(false);
          setReplyMessage("");
          setSelectedTicket(null);
        },
      });
    }
  };

  const handleStatusUpdate = (ticketId: string, status: SupportTicket["status"]) => {
    const ticket = ticketsList.find(t => t.id === ticketId);
    if (ticket) {
      saveMutation.mutate({
        key: "support_tickets",
        existingItems: ticketsList,
        item: { ...ticket, status, updated_at: new Date().toISOString() },
      }, {
        onSuccess: () => {
          toast({ title: "Status updated" });
        },
      });
    }
  };


  const filteredTickets = statusFilter === "all"
    ? tickets
    : tickets?.filter((t) => t.status === statusFilter);

  const openCount = tickets?.filter((t) => t.status === "open").length || 0;
  const inProgressCount = tickets?.filter((t) => t.status === "in_progress").length || 0;
  const resolvedCount = tickets?.filter((t) => t.status === "resolved" || t.status === "closed").length || 0;

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "urgent": return "bg-red-100 text-red-800";
      case "high": return "bg-orange-100 text-orange-800";
      case "medium": return "bg-yellow-100 text-yellow-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "open": return "bg-blue-100 text-blue-800";
      case "in_progress": return "bg-yellow-100 text-yellow-800";
      case "resolved": return "bg-green-100 text-green-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite' }} />
        </Box>
      </DashboardLayout>
    );
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Support Tickets</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Manage support requests from tenants
          </Box>
        </div>

        {/* Stats */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Tickets</CardTitle>
              <SupportAgentIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{tickets?.length || 0}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Open</CardTitle>
              <ErrorIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{openCount}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>In Progress</CardTitle>
              <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{inProgressCount}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Resolved</CardTitle>
              <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{resolvedCount}</Box>
            </CardContent>
          </Card>
        </Box>

        {/* Filter Tabs */}
        <Tabs value={statusFilter} onValueChange={setStatusFilter}>
          <TabsList>
            <TabsTrigger value="all">All ({tickets?.length || 0})</TabsTrigger>
            <TabsTrigger value="open">Open ({openCount})</TabsTrigger>
            <TabsTrigger value="in_progress">In Progress ({inProgressCount})</TabsTrigger>
            <TabsTrigger value="resolved">Resolved ({resolvedCount})</TabsTrigger>
          </TabsList>
        </Tabs>

        {/* Tickets Table */}
        <Card>
          <CardHeader>
            <CardTitle>Tickets</CardTitle>
          </CardHeader>
          <CardContent>
            {filteredTickets && filteredTickets.length > 0 ? (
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
                  {filteredTickets.map((ticket) => (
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
                        <Badge className={getPriorityColor(ticket.priority)}>
                          {ticket.priority}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className={getStatusColor(ticket.status)}>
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
                            onClick={() => {
                              setSelectedTicket(ticket);
                              setReplyDialogOpen(true);
                            }}
                          >
                            <ReplyIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                            Reply
                          </Button>
                          <Select
                            value={ticket.status}
                            onValueChange={(v) =>
                              handleStatusUpdate(ticket.id, v as SupportTicket["status"])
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

        {/* Reply Dialog */}
        <Dialog open={replyDialogOpen} onOpenChange={setReplyDialogOpen}>
          <DialogContent sx={{ maxWidth: '2xl' }}>
            <DialogHeader>
              <DialogTitle>Reply to Ticket</DialogTitle>
              <DialogDescription>
                {selectedTicket?.subject}
              </DialogDescription>
            </DialogHeader>

            {selectedTicket && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{selectedTicket.created_by}</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem' }}>{selectedTicket.message}</Box>
                </Box>

                {selectedTicket.responses.map((r) => (
                  <div key={r.created_at} className={`p-4 rounded-lg ${r.is_admin ? "bg-primary/10 ml-8" : "bg-muted"}`}>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mb: 0.5 }}>
                      {r.is_admin ? "Support Team" : selectedTicket.created_by}
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.875rem' }}>{r.message}</Box>
                  </div>
                ))}

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Quick Responses</Box>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                    {QUICK_RESPONSES.map((response, i) => (
                      <Button
                        key={response}
                        variant="outline"
                        size="sm"
                        onClick={() => setReplyMessage(response)}
                        sx={{ fontSize: '0.75rem' }}
                      >
                        Template {i + 1}
                      </Button>
                    ))}
                  </Box>
                </Box>

                <Textarea
                  value={replyMessage}
                  onChange={(e) => setReplyMessage(e.target.value)}
                  placeholder="Type your reply..."
                  rows={4}
                />
              </Box>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={() => setReplyDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() =>
                  selectedTicket && handleReply(selectedTicket.id, replyMessage)
                }
                disabled={!replyMessage.trim() || saveMutation.isPending}
              >
                {saveMutation.isPending ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : <EmailIcon sx={{ height: 16, width: 16, mr: 1 }} />}
                Send Reply
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Box>
    </DashboardLayout>
  );
}
