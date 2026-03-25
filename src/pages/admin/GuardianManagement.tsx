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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  useGuardians,
  useCreateGuardian,
  type CreateGuardianInput,
  type Guardian,
} from "@/hooks/useGuardians";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

const titleOptions = ["Mr", "Mrs", "Ms", "Dr", "Prof", "Rev"];
const contactMethods = [
  { value: "sms", label: "SMS" },
  { value: "email", label: "Email" },
  { value: "phone_call", label: "Phone Call" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "in_app", label: "In-App" },
];

export default function GuardianManagement() {
  const { t } = useTranslation('pages');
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

  const { data: guardians, isLoading, error: guardiansError } = useGuardians();
  const createGuardian = useCreateGuardian();

  const handleCreate = () => {
    createGuardian.mutate(newGuardian, {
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
        <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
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
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Guardian</DialogTitle>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="title">Title</Label>
                <Select
                  value={newGuardian.title || ""}
                  onValueChange={(value) =>
                    setNewGuardian({ ...newGuardian, title: value as CreateGuardianInput["title"] })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    {titleOptions.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="first_name">First Name</Label>
                <Input
                  id="first_name"
                  value={newGuardian.first_name}
                  onChange={(e) =>
                    setNewGuardian({ ...newGuardian, first_name: e.target.value })
                  }
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="last_name">Last Name</Label>
                <Input
                  id="last_name"
                  value={newGuardian.last_name}
                  onChange={(e) =>
                    setNewGuardian({ ...newGuardian, last_name: e.target.value })
                  }
                />
              </Box>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="phone">Phone (Primary)</Label>
                <Input
                  id="phone"
                  value={newGuardian.phone_primary}
                  onChange={(e) =>
                    setNewGuardian({ ...newGuardian, phone_primary: e.target.value })
                  }
                  placeholder="e.g., +254 7XX XXX XXX"
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={newGuardian.email || ""}
                  onChange={(e) =>
                    setNewGuardian({ ...newGuardian, email: e.target.value })
                  }
                />
              </Box>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="contact_method">Preferred Contact Method</Label>
              <Select
                value={newGuardian.preferred_contact_method || "sms"}
                onValueChange={(value) =>
                  setNewGuardian({
                    ...newGuardian,
                    preferred_contact_method: value as CreateGuardianInput["preferred_contact_method"],
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {contactMethods.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreate}
              disabled={
                !newGuardian.first_name ||
                !newGuardian.last_name ||
                !newGuardian.phone_primary ||
                createGuardian.isPending
              }
            >
              {createGuardian.isPending ? "Adding..." : "Add Guardian"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
