import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Box from "@mui/material/Box";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import FilterListIcon from "@mui/icons-material/FilterList";
import PeopleIcon from "@mui/icons-material/People";
import SearchIcon from "@mui/icons-material/Search";
import { useQuery } from "@tanstack/react-query";
import { fetchAllRecipients, type RecipientListItem } from "@/lib/api/communication";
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

export function RecipientsTab() {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>([]);
  const [filterType, setFilterType] = useState("all");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const { profile } = useAuth();

  // Fetch real recipients data via API
  const { data: recipients } = useQuery({
    queryKey: ["recipients", profile?.tenant_id, filterType],
    queryFn: async (): Promise<RecipientListItem[]> => {
      if (!profile?.tenant_id) return [];
      return fetchAllRecipients(filterType);
    },
    enabled: !!profile?.tenant_id,
  });

  const filteredRecipients = (recipients || []).filter((recipient) => {
    const matchesSearch =
      recipient.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      recipient.phone.includes(searchTerm) ||
      recipient.email.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesFilter = filterType === "all" || recipient.type === filterType;

    const matchesStatus =
      statusFilter === "all" || recipient.status === statusFilter;

    return matchesSearch && matchesFilter && matchesStatus;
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
        toast.success(
          `${selectedRecipients.length} recipients added to message`
        );
        setSelectedRecipients([]);
      } else if (action === "remove") {
        toast.success(`${selectedRecipients.length} recipients removed`);
        setSelectedRecipients([]);
      }
    } catch {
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Search and Filters */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <PeopleIcon sx={{ height: 20, width: 20 }} />
            Recipients Management
          </CardTitle>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <Box sx={{ flex: 1 }}>
              <Label htmlFor="search">Search Recipients</Label>
              <Box sx={{ position: 'relative' }}>
                <SearchIcon sx={{ position: 'absolute', left: 12, top: 12, height: 16, width: 16, color: 'text.secondary' }} />
                <Input
                  id="search"
                  placeholder="Search by name, phone, or email..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  sx={{ pl: 5 }}
                />
              </Box>
            </Box>
            <Box sx={{ width: '12rem' }}>
              <Label htmlFor="filter">Filter by Type</Label>
              <select
                id="filter"
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                sx={{ width: '100%', p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}
              >
                <option value="all">All Types</option>
                <option value="student">Students</option>
                <option value="parent">Parents</option>
                <option value="staff">Staff</option>
              </select>
            </Box>
          </Box>

          {selectedRecipients.length > 0 && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1.5, bgcolor: 'action.hover', borderRadius: 2 }}>
              <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
                {selectedRecipients.length} selected
              </Box>
              <Button size="sm" onClick={() => handleBulkAction("add")}>
                <AddIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                Add to Message
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleBulkAction("remove")}
              >
                <DeleteIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                Remove
              </Button>
            </Box>
          )}

          {showAdvancedFilters && (
            <Box sx={{ display: 'flex', gap: 2, p: 1.5, bgcolor: 'action.hover', borderRadius: 2 }}>
              <Box sx={{ width: '12rem' }}>
                <Label htmlFor="status-filter">Status</Label>
                <Box
                  component="select"
                  id="status-filter"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter((e.target as HTMLSelectElement).value)}
                  sx={{ width: '100%', p: 1, borderRadius: 1, border: '1px solid', borderColor: 'divider' }}
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </Box>
              </Box>
            </Box>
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
                <TableHead sx={{ width: 48 }}>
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
                  <TableCell sx={{ fontWeight: 500 }}>
                    {recipient.name}
                  </TableCell>
                  <TableCell>
                    <Badge variant={getTypeColor(recipient.type)}>
                      {recipient.type}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {recipient.type === "student" && (
                      <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {recipient.class}
                      </Box>
                    )}
                    {recipient.type === "parent" && (
                      <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        Parent of {recipient.student}
                      </Box>
                    )}
                    {recipient.type === "staff" && (
                      <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {recipient.role}
                      </Box>
                    )}
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                      <Box component="p" sx={{ fontSize: '0.875rem' }}>{recipient.phone}</Box>
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        {recipient.email}
                      </Box>
                    </Box>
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
          <Box sx={{ display: 'flex', gap: 2 }}>
            <Button onClick={() => navigate("/students")}>
              <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Add New Recipient
            </Button>
            <Button variant="outline" onClick={() => setShowAdvancedFilters((p) => !p)}>
              <FilterListIcon sx={{ height: 16, width: 16, mr: 1 }} />
              {showAdvancedFilters ? "Hide Advanced Filters" : "Advanced Filters"}
            </Button>
            <Button variant="outline" onClick={() => navigate("/admin/import")}>
              <PeopleIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Import Recipients
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
