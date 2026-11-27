/**
 * Guardian Management
 * Manage parent/guardian records and student relationships
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import PeopleIcon from "@mui/icons-material/People";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import PhoneIcon from "@mui/icons-material/Phone";
import EmailIcon from "@mui/icons-material/Email";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useGuardians,
  useCreateGuardian,
  type CreateGuardianInput,
  type Guardian,
} from "@/hooks/useGuardians";
import { CreateGuardianDialog } from "./CreateGuardianDialog";
import { describeFormError, type UxFormErrorView } from "@/components/ux/ux-form-errors";
import { namePartsForWire } from "@/components/ux/ux-person-name";

const GUARDIAN_FIELDS = ["first_name", "last_name", "phone_primary", "email"] as const;

import Box from "@mui/material/Box";

export default function GuardianManagement() {

  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newGuardian, setNewGuardian] = useState<CreateGuardianInput>({
    first_name: "",
    last_name: "",
    phone_primary: "",
    email: "",
    preferred_contact_method: "sms",
    sms_opt_in: true,
    email_opt_in: true,
  });

  const { data: guardians, isLoading, error, } = useGuardians();
  const createGuardian = useCreateGuardian();
  const [errorView, setErrorView] = useState<UxFormErrorView | null>(null);

  const handleCreate = () => {
    // class-validator's @IsOptional only skips null/undefined — NOT empty
    // strings. Sending email: "" runs @IsEmail() and 400s, so strip blank
    // optional string fields to undefined before posting.
    const payload: CreateGuardianInput = {
      ...newGuardian,
      // FR-016: one name part is enough; the other is sent as "".
      ...namePartsForWire(newGuardian.first_name, newGuardian.last_name),
      email: newGuardian.email?.trim() || undefined,
      phone_secondary: newGuardian.phone_secondary?.trim() || undefined,
      address: newGuardian.address?.trim() || undefined,
      city: newGuardian.city?.trim() || undefined,
      postal_code: newGuardian.postal_code?.trim() || undefined,
      occupation: newGuardian.occupation?.trim() || undefined,
      employer: newGuardian.employer?.trim() || undefined,
      work_phone: newGuardian.work_phone?.trim() || undefined,
      national_id: newGuardian.national_id?.trim() || undefined,
    };
    setErrorView(null);
    createGuardian.mutate(payload, {
      // FR-009/FR-011: keep every entry and name the rejected fields.
      onError: (error) => setErrorView(describeFormError(error, GUARDIAN_FIELDS)),
      onSuccess: () => {
        setShowCreateDialog(false);
        setNewGuardian({
          first_name: "",
          last_name: "",
          phone_primary: "",
          email: "",
          preferred_contact_method: "sms",
          sms_opt_in: true,
          email_opt_in: true,
        });
      },
    });
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader
          title="Guardian Management"
          description="Manage parent and guardian records"
        />
        <Button onClick={() => setShowCreateDialog(true)}>
          <PersonAddIcon sx={{ height: 16, width: 16, mr: 1 }} />
          Add Guardian
        </Button>
      </Box>

      {/* Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Guardians</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{guardians?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>With Phone</CardTitle>
            <PhoneIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {guardians?.filter((g: Guardian) => g.phone_primary).length || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>With Email</CardTitle>
            <EmailIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>
              {guardians?.filter((g: Guardian) => g.email).length || 0}
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Guardians Table */}
      <Card>
        <CardHeader>
          <CardTitle>Guardians</CardTitle>
          <CardDescription>{guardians?.length || 0} guardians registered</CardDescription>
        </CardHeader>
        <CardContent>
          {guardians && guardians.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Contact Preference</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Linked Students</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {guardians.map((guardian: Guardian) => (
                  <TableRow key={guardian.id}>
                    <TableCell sx={{ fontWeight: 500 }}>
                      {guardian.title ? `${guardian.title} ` : ""}
                      {guardian.first_name} {guardian.last_name}
                    </TableCell>
                    <TableCell>{guardian.phone_primary || "-"}</TableCell>
                    <TableCell>{guardian.email || "-"}</TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {guardian.preferred_contact_method?.replace("_", " ")}
                      </Badge>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      {guardian.student_guardians?.length || 0}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <PeopleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
              <p>No guardians registered</p>
              <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>Add guardians to link them to students</Box>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <CreateGuardianDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        guardian={newGuardian}
        onGuardianChange={setNewGuardian}
        onSubmit={handleCreate}
        isPending={createGuardian.isPending}
        errorView={errorView}
      />
    </Box>
  );
}
