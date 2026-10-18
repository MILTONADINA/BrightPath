/**
 * Owner Principal Transfer Requests
 *
 * Lists the owner tenant's real principal-transfer requests
 * (GET /owner/principal-transfer-requests) and lets the owner open a create
 * dialog. The create flow is school-scoped: pick a school, then the existing
 * RequestPrincipalTransfer dialog handles eligible-principal selection and the
 * POST /owner/principal-transfer-requests mutation (tenant derived server-side).
 */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import SwapHorizIcon from "@mui/icons-material/SwapHoriz";
import CircularProgress from "@mui/material/CircularProgress";
import Box from "@mui/material/Box";
import { format } from "date-fns";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { RequestPrincipalTransfer } from "@/components/owner/RequestPrincipalTransfer";
import { useAuth } from "@/contexts/AuthContext";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  fetchOwnerTransferRequests,
  fetchOwnerOrganization,
  fetchOrganizationSchools,
} from "@/lib/api/owner";

const STATUS_BADGE: Record<
  string,
  { variant: "outline" | "success" | "destructive" | "secondary"; label: string }
> = {
  pending: { variant: "secondary", label: "Pending" },
  approved: { variant: "success", label: "Approved" },
  rejected: { variant: "destructive", label: "Rejected" },
  cancelled: { variant: "outline", label: "Cancelled" },
};

function StatusBadge({ status }: { status: string }) {
  const key = (status || "pending").toLowerCase();
  const cfg = STATUS_BADGE[key] ?? { variant: "outline" as const, label: status };
  const Icon =
    key === "approved"
      ? CheckCircleIcon
      : key === "rejected" || key === "cancelled"
        ? CancelIcon
        : AccessTimeIcon;
  return (
    <Badge variant={cfg.variant} sx={{ gap: 0.5 }}>
      <Icon sx={{ height: 12, width: 12 }} />
      {cfg.label}
    </Badge>
  );
}

const TransferRequests = () => {
  const { profile } = useAuth();
  const [schoolId, setSchoolId] = useState("");

  const { data: requests, isLoading, error: requestsError, refetch: refetchRequests } = useQuery({
    // Keyed under "principal-transfer-requests" so the create dialog's
    // invalidateQueries(["principal-transfer-requests"]) refreshes this list.
    queryKey: ["principal-transfer-requests", "owner", profile?.tenant_id],
    queryFn: fetchOwnerTransferRequests,
    enabled: !!profile?.tenant_id,
  });

  const { data: organization, isLoading: organizationLoading, error: organizationError, refetch: refetchOrganization } = useQuery({
    queryKey: ["owner-organization", profile?.tenant_id],
    queryFn: fetchOwnerOrganization,
    enabled: !!profile?.tenant_id,
  });

  const { data: schools, isLoading: schoolsLoading, error: schoolsError, refetch: refetchSchools } = useQuery({
    queryKey: ["owner-org-schools", organization?.id],
    queryFn: () => fetchOrganizationSchools(organization!.id),
    enabled: !!organization?.id,
  });

  const selectedSchool = schools?.find((s) => s.id === schoolId);

  if (isLoading || organizationLoading || schoolsLoading) return <Box sx={{ py: 6, textAlign: "center" }}><CircularProgress size={28} /></Box>;
  // INV-TRUTH-001: request, organization, and school selector outages are not
  // an empty request history or an empty-but-actionable creation workflow.
  const readError = requestsError ?? organizationError ?? schoolsError;
  if (readError) return <ErrorState error={readError} retry={() => { void Promise.all([refetchRequests(), refetchOrganization(), refetchSchools()]); }} />;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div>
          <Box component="h1" sx={{ fontSize: "1.875rem", fontWeight: 700 }}>
            Principal Transfer Requests
          </Box>
          <Box component="p" sx={{ color: "text.secondary" }}>
            Create and track principal transfers between schools
          </Box>
        </div>
      </Box>

      <Card>
        <CardHeader>
          <CardTitle>Create a Request</CardTitle>
          <CardDescription>
            Select a school, then choose the staff member to take over as
            principal. The request is sent to platform administrators for
            approval.
          </CardDescription>
        </CardHeader>
        <CardContent
          sx={{ display: "flex", flexDirection: "column", gap: 2, maxWidth: 480 }}
        >
          <Box>
            <Label htmlFor="school-select">School</Label>
            <Select value={schoolId} onValueChange={setSchoolId}>
              <SelectTrigger id="school-select">
                <SelectValue placeholder="Choose a school" />
              </SelectTrigger>
              <SelectContent>
                {(schools ?? []).map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
          {selectedSchool && (
            <RequestPrincipalTransfer schoolId={selectedSchool.id} />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <SwapHorizIcon sx={{ height: 20, width: 20 }} />
            Transfer Requests
          </CardTitle>
          <CardDescription>
            Requests awaiting or completed platform review
          </CardDescription>
        </CardHeader>
        <CardContent
          sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}
        >
          {(requests ?? []).length === 0 ? (
            <Box
              component="p"
              sx={{
                color: "text.secondary",
                fontSize: "0.875rem",
                py: 3,
                textAlign: "center",
              }}
            >
              No transfer requests yet. Create one above to get started.
            </Box>
          ) : (
            (requests ?? []).map((r) => (
              <Box
                key={r.id}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  p: 2,
                  border: 1,
                  borderColor: "divider",
                  borderRadius: "8px",
                }}
              >
                <div>
                  <Box component="h3" sx={{ fontWeight: 600 }}>
                    {r.from_principal?.full_name || "Current principal"} →{" "}
                    {r.to_principal?.full_name || "New principal"}
                  </Box>
                  <Box
                    component="p"
                    sx={{ fontSize: "0.875rem", color: "text.secondary" }}
                  >
                    {r.reason || "Owner-initiated transfer"}
                    {r.created_at
                      ? ` · ${format(new Date(r.created_at), "MMM d, yyyy")}`
                      : ""}
                  </Box>
                </div>
                <StatusBadge status={r.status} />
              </Box>
            ))
          )}
        </CardContent>
      </Card>
    </Box>
  );
};

export default TransferRequests;
