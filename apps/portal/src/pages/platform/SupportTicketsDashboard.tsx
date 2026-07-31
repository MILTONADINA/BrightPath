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
import { useSupportTickets, useUpdateSupportTicket } from "@/hooks/usePlatform";
import type { SupportTicket } from "@/lib/api/platform";
import Box from "@mui/material/Box";

import { SupportTicketStatsCards } from "./SupportTicketStatsCards";
import { SupportTicketTable } from "./SupportTicketTable";

export default function SupportTicketsDashboard() {
  const { toast } = useToast();

  const [statusFilter, setStatusFilter] = useState<string>("all");

  const { data: tickets, isLoading, error } = useSupportTickets();
  const updateMutation = useUpdateSupportTicket();

  const ticketsList = tickets || [];

  const handleStatusUpdate = (ticketId: string, status: SupportTicket["status"]) => {
    updateMutation.mutate({ id: ticketId, ticket: { status } }, {
      onSuccess: () => toast({ title: "Status updated" }),
    });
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
          <CircularProgress size={32} />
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
          onStatusUpdate={handleStatusUpdate}
        />
      </Box>
    </DashboardLayout>
  );
}
