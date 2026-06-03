/**
 * Support Tickets Dashboard
 * Platform Admin - View and manage support tickets from tenants
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import {
  usePlatformSettingsValue,
  useSavePlatformSettingsArrayItem,
} from "@/hooks/usePlatformSettings";
import Box from "@mui/material/Box";

import { SupportTicketStatsCards } from "./SupportTicketStatsCards";
import { SupportTicketTable } from "./SupportTicketTable";
import { SupportTicketReplyDialog } from "./SupportTicketReplyDialog";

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

export default function SupportTicketsDashboard() {
  const { toast } = useToast();

  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [replyDialogOpen, setReplyDialogOpen] = useState(false);
  const [replyMessage, setReplyMessage] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const { data: tickets, isLoading, error } = usePlatformSettingsValue<SupportTicket[]>("support_tickets");
  const saveMutation = useSavePlatformSettingsArrayItem<SupportTicket>();

  const ticketsList = tickets || [];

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

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite' }} />
        </Box>
      </DashboardLayout>
    );
  }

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

        <SupportTicketStatsCards
          totalCount={tickets?.length || 0}
          openCount={openCount}
          inProgressCount={inProgressCount}
          resolvedCount={resolvedCount}
        />

        <Tabs value={statusFilter} onValueChange={setStatusFilter}>
          <TabsList>
            <TabsTrigger value="all">All ({tickets?.length || 0})</TabsTrigger>
            <TabsTrigger value="open">Open ({openCount})</TabsTrigger>
            <TabsTrigger value="in_progress">In Progress ({inProgressCount})</TabsTrigger>
            <TabsTrigger value="resolved">Resolved ({resolvedCount})</TabsTrigger>
          </TabsList>
        </Tabs>

        <SupportTicketTable
          tickets={filteredTickets}
          onReply={(ticket) => {
            setSelectedTicket(ticket as SupportTicket);
            setReplyDialogOpen(true);
          }}
          onStatusUpdate={handleStatusUpdate}
        />

        <SupportTicketReplyDialog
          open={replyDialogOpen}
          onOpenChange={setReplyDialogOpen}
          ticket={selectedTicket}
          replyMessage={replyMessage}
          onReplyMessageChange={setReplyMessage}
          onSendReply={() => selectedTicket && handleReply(selectedTicket.id, replyMessage)}
          isSending={saveMutation.isPending}
        />
      </Box>
    </DashboardLayout>
  );
}
