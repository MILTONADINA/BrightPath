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
        <div className="flex items-center justify-center min-h-[400px]">
          <CircularProgress className="h-8 w-8 animate-spin" />
        </div>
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
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Support Tickets</h1>
          <p className="text-muted-foreground">
            Manage support requests from tenants
          </p>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Tickets</CardTitle>
              <SupportAgentIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{tickets?.length || 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Open</CardTitle>
              <ErrorIcon className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{openCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">In Progress</CardTitle>
              <AccessTimeIcon className="h-4 w-4 text-yellow-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{inProgressCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Resolved</CardTitle>
              <CheckCircleIcon className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{resolvedCount}</div>
            </CardContent>
          </Card>
        </div>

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
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTickets.map((ticket) => (
                    <TableRow key={ticket.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">{ticket.subject}</div>
                          <div className="text-xs text-muted-foreground truncate max-w-[200px]">
                            {ticket.message}
                          </div>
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
                      <TableCell className="text-sm text-muted-foreground">
                        {formatDistanceToNow(new Date(ticket.created_at), { addSuffix: true })}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedTicket(ticket);
                              setReplyDialogOpen(true);
                            }}
                          >
                            <ReplyIcon className="h-4 w-4 mr-1" />
                            Reply
                          </Button>
                          <Select
                            value={ticket.status}
                            onValueChange={(v) =>
                              handleStatusUpdate(ticket.id, v as SupportTicket["status"])
                            }
                          >
                            <SelectTrigger className="w-28 h-8">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="open">Open</SelectItem>
                              <SelectItem value="in_progress">In Progress</SelectItem>
                              <SelectItem value="resolved">Resolved</SelectItem>
                              <SelectItem value="closed">Closed</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <SupportAgentIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No tickets in this category</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Reply Dialog */}
        <Dialog open={replyDialogOpen} onOpenChange={setReplyDialogOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Reply to Ticket</DialogTitle>
              <DialogDescription>
                {selectedTicket?.subject}
              </DialogDescription>
            </DialogHeader>

            {selectedTicket && (
              <div className="space-y-4">
                <div className="p-4 bg-muted rounded-lg">
                  <p className="text-sm font-medium">{selectedTicket.created_by}</p>
                  <p className="text-sm">{selectedTicket.message}</p>
                </div>

                {selectedTicket.responses.map((r) => (
                  <div key={r.created_at} className={`p-4 rounded-lg ${r.is_admin ? "bg-primary/10 ml-8" : "bg-muted"}`}>
                    <p className="text-xs text-muted-foreground mb-1">
                      {r.is_admin ? "Support Team" : selectedTicket.created_by}
                    </p>
                    <p className="text-sm">{r.message}</p>
                  </div>
                ))}

                <div className="space-y-2">
                  <p className="text-sm font-medium">Quick Responses</p>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_RESPONSES.map((response, i) => (
                      <Button
                        key={response}
                        variant="outline"
                        size="sm"
                        onClick={() => setReplyMessage(response)}
                        className="text-xs"
                      >
                        Template {i + 1}
                      </Button>
                    ))}
                  </div>
                </div>

                <Textarea
                  value={replyMessage}
                  onChange={(e) => setReplyMessage(e.target.value)}
                  placeholder="Type your reply..."
                  rows={4}
                />
              </div>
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
                {saveMutation.isPending ? <CircularProgress className="h-4 w-4 mr-2" /> : <EmailIcon className="h-4 w-4 mr-2" />}
                Send Reply
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
