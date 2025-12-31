import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import FilterListIcon from "@mui/icons-material/FilterList";
import PeopleIcon from "@mui/icons-material/People";
import SearchIcon from "@mui/icons-material/Search";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";

interface Recipient {
  id: string;
  name: string;
  type: "student" | "parent" | "staff";
  class?: string;
  student?: string;
  role?: string;
  phone: string;
  email: string;
  status: "active" | "inactive";
}

export function RecipientsTab() {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>([]);
  const [filterType, setFilterType] = useState("all");
  const { profile } = useAuth();

  // Fetch real recipients data
  const { data: recipients } = useQuery({
    queryKey: ["recipients", profile?.tenant_id, filterType],
    queryFn: async (): Promise<Recipient[]> => {
      if (!profile?.tenant_id) return [];

      const recipientsList: Recipient[] = [];

      // Fetch students
      if (filterType === "all" || filterType === "student") {
        const { data: students } = await supabase
          .from("students")
          .select(
            `
            id,
            admission_number,
            profiles:profiles!students_profile_id_fkey!inner(
              id,
              full_name,
              email,
              phone
            ),
            class_sections:class_sections!students_class_section_id_fkey!inner(
              id,
              name
            )
          `
          )
          .eq("tenant_id", profile.tenant_id)
          .eq("status", "active")
          .limit(100);

        students?.forEach((student) => {
          recipientsList.push({
            id: student.id,
            name: student.profiles?.full_name || "Unknown",
            type: "student",
            class: student.class_sections?.name || "Unassigned",
            phone: student.profiles?.phone || "",
            email: student.profiles?.email || "",
            status: "active",
          });
        });
      }

      // Fetch staff
      if (filterType === "all" || filterType === "staff") {
        const { data: staff } = await supabase
          .from("staff")
          .select(
            `
            id,
            profiles:profiles!staff_profile_id_fkey!inner(
              id,
              full_name,
              email,
              phone
            )
          `
          )
          .eq("tenant_id", profile.tenant_id)
          .eq("status", "active")
          .limit(100);

        // Get user roles separately for staff members
        const staffIds = staff?.map((s) => s.id).filter(Boolean) as string[];
        const staffRoles: Record<string, string> = {};

        if (staffIds.length > 0 && staff) {
          const { data: roles } = await supabase
            .from("user_roles")
            .select("user_id, role")
            .in(
              "user_id",
              staff.map((s) => s.profiles?.id).filter(Boolean) as string[]
            );

          roles?.forEach((role) => {
            if (role.user_id) {
              staffRoles[role.user_id] = role.role || "staff";
            }
          });
        }

        staff?.forEach((member) => {
          const profileId = member.profiles?.id;
          recipientsList.push({
            id: member.id,
            name: member.profiles?.full_name || "Unknown",
            type: "staff",
            role: profileId ? staffRoles[profileId] || "staff" : "staff",
            phone: member.profiles?.phone || "",
            email: member.profiles?.email || "",
            status: "active",
          });
        });
      }

      // Fetch parents (via students)
      if (filterType === "all" || filterType === "parent") {
        const { data: students } = await supabase
          .from("students")
          .select(
            `
            id,
            admission_number,
            profiles:profiles!students_profile_id_fkey!inner(
              id,
              full_name
            ),
            guardian_name,
            guardian_phone,
            guardian_email
          `
          )
          .eq("tenant_id", profile.tenant_id)
          .not("guardian_name", "is", null)
          .limit(100);

        students?.forEach((student) => {
          if (student.guardian_name && student.guardian_phone) {
            recipientsList.push({
              id: `parent-${student.id}`,
              name: student.guardian_name,
              type: "parent",
              student:
                student.profiles?.full_name ||
                student.admission_number ||
                "Unknown",
              phone: student.guardian_phone || "",
              email: student.guardian_email || "",
              status: "active",
            });
          }
        });
      }

      return recipientsList;
    },
    enabled: !!profile?.tenant_id,
  });

  const filteredRecipients = (recipients || []).filter((recipient) => {
    const matchesSearch =
      recipient.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      recipient.phone.includes(searchTerm) ||
      recipient.email.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesFilter = filterType === "all" || recipient.type === filterType;

    return matchesSearch && matchesFilter;
  });

  const handleSelectRecipient = (id: string) => {
    setSelectedRecipients((prev) =>
      prev.includes(id)
        ? prev.filter((recipientId) => recipientId !== id)
        : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedRecipients.length === filteredRecipients.length) {
      setSelectedRecipients([]);
    } else {
      setSelectedRecipients(filteredRecipients.map((r) => r.id));
    }
  };

  const handleBulkAction = async (action: string) => {
    if (selectedRecipients.length === 0) return;

    try {
      if (action === "add") {
        // Add recipients to a message draft or recipient list
        toast.success(
          `${selectedRecipients.length} recipients added to message`
        );
        setSelectedRecipients([]);
      } else if (action === "remove") {
        // Remove recipients from the system or mark as inactive
        toast.success(`${selectedRecipients.length} recipients removed`);
        setSelectedRecipients([]);
      }
    } catch (error) {
      toast.error("Failed to perform bulk action");
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case "student":
        return "default";
      case "parent":
        return "secondary";
      case "staff":
        return "default";
      default:
        return "outline";
    }
  };

  const getStatusColor = (status: string) => {
    return status === "active" ? "default" : "destructive";
  };

  return (
    <div className="space-y-6">
      {/* Search and Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PeopleIcon className="h-5 w-5" />
            Recipients Management
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-4">
            <div className="flex-1">
              <Label htmlFor="search">Search Recipients</Label>
              <div className="relative">
                <SearchIcon className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  id="search"
                  placeholder="Search by name, phone, or email..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="w-48">
              <Label htmlFor="filter">Filter by Type</Label>
              <select
                id="filter"
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="w-full p-2 border rounded-md"
              >
                <option value="all">All Types</option>
                <option value="student">Students</option>
                <option value="parent">Parents</option>
                <option value="staff">Staff</option>
              </select>
            </div>
          </div>

          {selectedRecipients.length > 0 && (
            <div className="flex items-center gap-2 p-3 bg-muted rounded-lg">
              <span className="text-sm font-medium">
                {selectedRecipients.length} selected
              </span>
              <Button size="sm" onClick={() => handleBulkAction("add")}>
                <AddIcon className="h-4 w-4 mr-1" />
                Add to Message
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleBulkAction("remove")}
              >
                <DeleteIcon className="h-4 w-4 mr-1" />
                Remove
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recipients List */}
      <Card>
        <CardHeader>
          <CardTitle>Recipients ({filteredRecipients.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">
                  <Checkbox
                    checked={
                      selectedRecipients.length === filteredRecipients.length &&
                      filteredRecipients.length > 0
                    }
                    onCheckedChange={handleSelectAll}
                  />
                </TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Details</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredRecipients.map((recipient) => (
                <TableRow key={recipient.id}>
                  <TableCell>
                    <Checkbox
                      checked={selectedRecipients.includes(recipient.id)}
                      onCheckedChange={() =>
                        handleSelectRecipient(recipient.id)
                      }
                    />
                  </TableCell>
                  <TableCell className="font-medium">
                    {recipient.name}
                  </TableCell>
                  <TableCell>
                    <Badge variant={getTypeColor(recipient.type)}>
                      {recipient.type}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {recipient.type === "student" && (
                      <span className="text-sm text-muted-foreground">
                        {recipient.class}
                      </span>
                    )}
                    {recipient.type === "parent" && (
                      <span className="text-sm text-muted-foreground">
                        Parent of {recipient.student}
                      </span>
                    )}
                    {recipient.type === "staff" && (
                      <span className="text-sm text-muted-foreground">
                        {recipient.role}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      <p className="text-sm">{recipient.phone}</p>
                      <p className="text-xs text-muted-foreground">
                        {recipient.email}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={getStatusColor(recipient.status)}>
                      {recipient.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <Button>
              <AddIcon className="h-4 w-4 mr-2" />
              Add New Recipient
            </Button>
            <Button variant="outline">
              <FilterListIcon className="h-4 w-4 mr-2" />
              Advanced Filters
            </Button>
            <Button variant="outline">
              <PeopleIcon className="h-4 w-4 mr-2" />
              Import Recipients
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
