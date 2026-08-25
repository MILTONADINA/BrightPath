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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { SupportTicketStatsCards } from "./SupportTicketStatsCards";
import { SupportTicketTable } from "./SupportTicketTable";

export default function SupportTicketsDashboard() {
  const { toast } = useToast();

  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  const {
    data: tickets,
    aggregates,
    isLoading,
    error,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useSupportTickets(statusFilter === "all" ? undefined : statusFilter, search || undefined);
  const updateMutation = useUpdateSupportTicket();

  const handleStatusUpdate = (ticketId: string, status: SupportTicket["status"]) => {
    updateMutation.mutate({ id: ticketId, ticket: { status } }, {
      onSuccess: () => toast({ title: "Status updated" }),
    });
  };

  const openCount = aggregates?.open ?? 0;
  const inProgressCount = aggregates?.inProgress ?? 0;
  const resolvedCount = aggregates?.resolved ?? 0;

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
          totalCount={aggregates?.total ?? 0}
          openCount={openCount}
          inProgressCount={inProgressCount}
          resolvedCount={resolvedCount}
        />

        <Tabs value={statusFilter} onValueChange={setStatusFilter}>
          <TabsList>
            <TabsTrigger value="all">All ({aggregates?.total ?? 0})</TabsTrigger>
            <TabsTrigger value="open">Open ({openCount})</TabsTrigger>
            <TabsTrigger value="in_progress">In Progress ({inProgressCount})</TabsTrigger>
            <TabsTrigger value="resolved">Resolved ({resolvedCount})</TabsTrigger>
          </TabsList>
        </Tabs>

        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search subject, description, or tenant..."
          sx={{ maxWidth: 480 }}
        />

        <SupportTicketTable
          tickets={tickets}
          onStatusUpdate={handleStatusUpdate}
        />
        {hasNextPage && (
          <Button onClick={() => void fetchNextPage()} disabled={isFetchingNextPage}>
            {isFetchingNextPage ? "Loading..." : "Load more tickets"}
          </Button>
        )}
      </Box>
    </DashboardLayout>
  );
}
