import { useParams, useNavigate } from "react-router-dom";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import EditIcon from "@mui/icons-material/Edit";
import SaveIcon from "@mui/icons-material/Save";
import Box from "@mui/material/Box";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { fetchStaffById, updateStaff, type Staff } from "@/lib/api/staff";
import { toast } from "sonner";
import { EmploymentTabsContainer } from "@/components/staff/employment/EmploymentTabsContainer";
import { useEmploymentGrants } from "@/components/staff/employment/useEmploymentGrants";
import { recordOf } from "@/components/staff/employment/recordOf";
import { listEmploymentChoices } from "@/lib/api/hr-employment-choices";
import { CurrentTransitionField } from "@/pages/employment/components/CurrentTransitionField";
import { withoutProtectedEmploymentFields } from "@/pages/employment/staffEmploymentFields";

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <Box>
      <Box component="dt" sx={{ fontSize: "0.75rem", color: "text.secondary", textTransform: "uppercase", letterSpacing: 0.4 }}>
        {label}
      </Box>
      <Box component="dd" sx={{ fontSize: "0.875rem", fontWeight: 500, m: 0, mt: 0.5 }}>
        {value ?? "—"}
      </Box>
    </Box>
  );
}

/**
 * Staff member detail / edit page.
 *
 * Routed at /staff/:id (view) and /staff/:id/edit (edit) — these targets were
 * previously dead-ends from the staff directory View/Edit buttons (audit F-010).
 * `id` is a staff row id from the directory list (useStaff), so fetchStaffById
 * and updateStaff are the correct contract.
 */
export default function StaffDetails({ initialEdit = false }: { initialEdit?: boolean }) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(initialEdit);
  const grants = useEmploymentGrants();
  const [draft, setDraft] = useState<Partial<Staff>>({});

  const staffQuery = useQuery({
    queryKey: ["staff-details", id],
    queryFn: () => fetchStaffById(id!),
    enabled: !!id,
  });

  const staff = staffQuery.data;
  // The employment the server already holds, for a viewer whose grant lists it.
  const wanted = grants.canRead || grants.writable.length > 0;
  const choice = useQuery({
    queryKey: ["hr-employment-choice", staff?.id],
    queryFn: () => listEmploymentChoices(undefined, staff!.id),
    enabled: wanted && !!staff,
    retry: false,
    gcTime: 0,
  });
  const person = choice.data?.data.find(
    (p) => p.staff_id === staff?.id && p.organization_id === staff?.organization_id,
  );
  const fullName =
    staff?.profiles?.full_name ||
    [staff?.users?.first_name, staff?.users?.last_name].filter(Boolean).join(" ") ||
    staff?.staff_number ||
    "Staff Member";

  const updateMutation = useMutation({
    mutationFn: (input: Partial<Staff>) => updateStaff(id!, withoutProtectedEmploymentFields(input)),
    onSuccess: () => {
      toast.success("Staff member updated");
      setEditing(false);
      setDraft({});
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ["staff-details", id] }),
        queryClient.invalidateQueries({ queryKey: ["staff"] }),
      ]);
    },
    onError: (e) => toast.error((e as Error)?.message || "Could not save changes"),
  });

  const get = <K extends keyof Staff>(key: K): Staff[K] | undefined =>
    (key in draft ? draft[key] : staff?.[key]) as Staff[K] | undefined;
  const set = (key: keyof Staff, value: unknown) => setDraft((d) => ({ ...d, [key]: value }));

  return (
    <DashboardLayout>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
          <Button variant="ghost" size="icon" onClick={() => { void navigate("/staff"); /* navigate result is handled by the router */ }} aria-label="Back to staff directory">
            <ArrowBackIcon sx={{ height: 16, width: 16 }} />
          </Button>
          <Box sx={{ flex: 1 }}>
            <Box component="h1" sx={{ fontSize: "1.875rem", fontWeight: 700 }}>
              {staffQuery.isLoading ? "Loading…" : fullName}
            </Box>
            <Box component="p" sx={{ color: "text.secondary" }}>
              {staff?.staff_number ? `Staff #${staff.staff_number}` : `ID: ${id}`}
            </Box>
          </Box>
          {!staffQuery.isError && !editing && (
            <Button variant="outline" onClick={() => setEditing(true)} disabled={staffQuery.isLoading}>
              <EditIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Edit
            </Button>
          )}
          {editing && (
            <Box sx={{ display: "flex", gap: 1 }}>
              <Button variant="ghost" onClick={() => { setEditing(false); setDraft({}); }}>Cancel</Button>
              <Button onClick={() => updateMutation.mutate(draft)} disabled={updateMutation.isPending || Object.keys(draft).length === 0}>
                <SaveIcon sx={{ height: 16, width: 16, mr: 1 }} />
                {updateMutation.isPending ? "Saving…" : "Save"}
              </Button>
            </Box>
          )}
        </Box>

        {staffQuery.isError && (
          <Card>
            <CardContent sx={{ p: 4, textAlign: "center", color: "error.main" }}>
              Could not load this staff member. {(staffQuery.error as Error)?.message || "They may not exist or you may not have access."}
              <Box sx={{ mt: 2 }}>
                <Button variant="outline" onClick={() => { void staffQuery.refetch(); /* TanStack refetch/invalidate resolves instead of rejecting by default */ }}>Retry</Button>
              </Box>
            </CardContent>
          </Card>
        )}

        {staffQuery.isLoading && (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
            <Skeleton sx={{ height: 24, width: "40%" }} />
            <Skeleton sx={{ height: 120, width: "100%" }} />
          </Box>
        )}

        {!staffQuery.isError && !staffQuery.isLoading && staff && (
          <Card>
            <CardHeader>
              <CardTitle>Employment Details</CardTitle>
              <CardDescription>Designation, department and employment status (status is read-only and changes only through recorded employment transitions)</CardDescription>
            </CardHeader>
            <CardContent>
              <Box component="dl" sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(3, 1fr)" }, m: 0 }}>
                <Field label="Full Name" value={fullName} />
                <Field label="Email" value={staff.profiles?.email || staff.users?.email} />
                <Field
                  label="Designation"
                  value={editing
                    ? <Input value={String(get("designation") ?? "")} onChange={(e) => set("designation", e.target.value)} />
                    : staff.designation}
                />
                <Field
                  label="Department"
                  value={editing
                    ? <Input value={String(get("department") ?? "")} onChange={(e) => set("department", e.target.value)} />
                    : staff.department}
                />
                <Field
                  label="Phone"
                  value={editing
                    ? <Input value={String(get("phone") ?? "")} onChange={(e) => set("phone", e.target.value)} />
                    : staff.phone}
                />
                <Field label="Employment Type" value={staff.employee_type} />
                <Field
                  label="Employment status"
                  value={<CurrentTransitionField staffId={id ?? ""} legacyStatus={staff.employment_status} />}
                />
                <Field label="Hire Date" value={staff.hire_date} />
                <Field label="National ID" value={staff.national_id} />
              </Box>
            </CardContent>
          </Card>
        )}

        {/* feature-17: renders only a disabled state while the release profile disables hr/* */}
        {!staffQuery.isError && !staffQuery.isLoading && staff && (
          <EmploymentTabsContainer
            key={staff.id}
            staffId={staff.id}
            userId={staff.user_id}
            organizationId={staff.organization_id}
            personName={fullName}
            heldPartitions={grants.readable}
            writablePartitions={grants.writable}
            canLink={grants.canLink}
            canRead={grants.canRead && (!person?.employment || person.employment.effective_from !== null)}
            initialRecord={recordOf(person)}
            recordPending={wanted && choice.isLoading}
            onChanged={() => void choice.refetch()}
          />
        )}
      </Box>
    </DashboardLayout>
  );
}
