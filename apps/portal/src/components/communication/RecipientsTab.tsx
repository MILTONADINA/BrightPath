import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Box from "@mui/material/Box";
import AddIcon from "@mui/icons-material/Add";
import PeopleIcon from "@mui/icons-material/People";
import SearchIcon from "@mui/icons-material/Search";
import CircularProgress from "@mui/material/CircularProgress";
import { useQuery } from "@tanstack/react-query";
import { fetchCommunicationRecipients, type RecipientListItem } from "@/lib/api/communication";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ErrorState } from "@/components/shared/ErrorState";
import {  } from "@mui/material";

type RecipientType = RecipientListItem["type"];
type CandidateType = "students" | "parents" | "staff";

function candidateText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function toRecipient(row: Record<string, unknown>, type: CandidateType): RecipientListItem {
  const singular = type.slice(0, -1) as RecipientType;
  const sourceId = candidateText(row.recipient_id) || candidateText(row.id);
  const name = candidateText(row.full_name) ||
    [candidateText(row.first_name), candidateText(row.last_name)].filter(Boolean).join(" ") ||
    candidateText(row.admission_number) || candidateText(row.staff_number) || "Unnamed recipient";
  return {
    id: `${singular}:${sourceId}`,
    name,
    type: singular,
    detail: candidateText(row.admission_number) || candidateText(row.staff_number),
  };
}

export function RecipientsTab() {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>([]);
  const [filterType, setFilterType] = useState("all");
  const { profile } = useAuth();
  const organizationId = profile?.organization_id ?? profile?.school_id;

  const { data: recipients, isLoading, error, refetch } = useQuery({
    queryKey: ["recipients", profile?.tenant_id, organizationId, filterType],
    queryFn: async (): Promise<RecipientListItem[]> => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      const requestedTypes: CandidateType[] = filterType === "all"
        ? ["students", "parents", "staff"]
        : [`${filterType}s` as CandidateType];
      const groups = await Promise.all(
        requestedTypes.map(async (type) => ({
          type,
          rows: await fetchCommunicationRecipients(type, organizationId),
        })),
      );
      return groups.flatMap(({ type, rows }) => rows.map((row) => toRecipient(row, type)));
    },
    enabled: !!profile?.tenant_id,
  });

  const filteredRecipients = (recipients || []).filter((recipient) => {
    const matchesSearch =
      recipient.name.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesFilter = filterType === "all" || recipient.type === filterType;

    return matchesSearch && matchesFilter;
  });

  const handleSelectRecipient = (id: string) => setSelectedRecipients((prev) =>
    prev.includes(id) ? prev.filter((recipientId) => recipientId !== id) : [...prev, id]
  );

  const handleSelectAll = () => {
    if (selectedRecipients.length === filteredRecipients.length) {
      setSelectedRecipients([]);
    } else {
      setSelectedRecipients(filteredRecipients.map((r) => r.id));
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

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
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
                  placeholder="Search by name..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  sx={{ pl: 5 }}
                />
              </Box>
            </Box>
            <Box sx={{ width: '12rem' }}>
              <Label htmlFor="filter">Filter by Type</Label>
              <Box component="select"
                id="filter"
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                sx={{ width: '100%', p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}
              >
                <option value="all">All Types</option>
                <option value="student">Students</option>
                <option value="parent">Parents</option>
                <option value="staff">Staff</option>
              </Box>
            </Box>
          </Box>

        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            Recipients{!isLoading && !error ? ` (${filteredRecipients.length})` : ""}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}><CircularProgress /></Box>
          ) : error ? (
            <ErrorState
              error={error}
              title="Failed to load recipients"
              retry={() => void refetch()}
            />
          ) : filteredRecipients.length === 0 ? (
            <Box sx={{ textAlign: "center", py: 6, color: "text.secondary" }}>No recipients found.</Box>
          ) : (
            <>
              <Box sx={{ color: "text.secondary", fontSize: "0.75rem", mb: 1 }}>
                Showing up to 1,000 recipients per type from the tenant directory.
              </Box>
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
                    <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {recipient.detail || "—"}
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
              </Table>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <Button onClick={() => { void navigate("/students"); }}>
              <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Add New Recipient
            </Button>
            <Button variant="outline" onClick={() => { void navigate("/admin/import"); }}>
              <PeopleIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Import Recipients
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
