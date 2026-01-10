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
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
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
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader
          title="Guardian Management"
          description="Manage parent and guardian records"
        />
        <Button onClick={() => setShowCreateDialog(true)}>
          <PersonAddIcon className="h-4 w-4 mr-2" />
          Add Guardian
        </Button>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Guardians</CardTitle>
            <PeopleIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{guardians?.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">With Phone</CardTitle>
            <PhoneIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {guardians?.filter((g: Guardian) => g.phone_primary).length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">With Email</CardTitle>
            <EmailIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600">
              {guardians?.filter((g: Guardian) => g.email).length || 0}
            </div>
          </CardContent>
        </Card>
      </div>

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
                  <TableHead className="text-center">Linked Students</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {guardians.map((guardian: Guardian) => (
                  <TableRow key={guardian.id}>
                    <TableCell className="font-medium">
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
                    <TableCell className="text-center">
                      {guardian.student_guardians?.length || 0}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <PeopleIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>No guardians registered</p>
              <p className="text-sm mt-2">Add guardians to link them to students</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Guardian</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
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
              </div>
              <div className="space-y-2">
                <Label htmlFor="first_name">First Name</Label>
                <Input
                  id="first_name"
                  value={newGuardian.first_name}
                  onChange={(e) =>
                    setNewGuardian({ ...newGuardian, first_name: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="last_name">Last Name</Label>
                <Input
                  id="last_name"
                  value={newGuardian.last_name}
                  onChange={(e) =>
                    setNewGuardian({ ...newGuardian, last_name: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="phone">Phone (Primary)</Label>
                <Input
                  id="phone"
                  value={newGuardian.phone_primary}
                  onChange={(e) =>
                    setNewGuardian({ ...newGuardian, phone_primary: e.target.value })
                  }
                  placeholder="e.g., +254 7XX XXX XXX"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={newGuardian.email || ""}
                  onChange={(e) =>
                    setNewGuardian({ ...newGuardian, email: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="space-y-2">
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
            </div>
          </div>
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
    </div>
  );
}
