import { useState } from "react";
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
import { Users, Search, Filter, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

export function RecipientsTab() {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>([]);
  const [filterType, setFilterType] = useState("all");

  // Mock data for demonstration
  const mockRecipients = [
    {
      id: "1",
      name: "John Kamau",
      type: "student",
      class: "Form 1 East",
      phone: "+254712345678",
      email: "john.kamau@email.com",
      status: "active",
    },
    {
      id: "2",
      name: "Sarah Wanjiku",
      type: "student",
      class: "Form 2 West",
      phone: "+254723456789",
      email: "sarah.wanjiku@email.com",
      status: "active",
    },
    {
      id: "3",
      name: "Mary Ochieng",
      type: "parent",
      student: "John Kamau",
      phone: "+254734567890",
      email: "mary.ochieng@email.com",
      status: "active",
    },
    {
      id: "4",
      name: "Peter Kimani",
      type: "staff",
      role: "Teacher",
      phone: "+254745678901",
      email: "peter.kimani@school.edu",
      status: "active",
    },
    {
      id: "5",
      name: "Jane Muthoni",
      type: "parent",
      student: "Sarah Wanjiku",
      phone: "+254756789012",
      email: "jane.muthoni@email.com",
      status: "inactive",
    },
  ];

  const filteredRecipients = mockRecipients.filter(recipient => {
    const matchesSearch = recipient.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        recipient.phone.includes(searchTerm) ||
                        recipient.email.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesFilter = filterType === "all" || recipient.type === filterType;
    
    return matchesSearch && matchesFilter;
  });

  const handleSelectRecipient = (id: string) => {
    setSelectedRecipients(prev => 
      prev.includes(id) 
        ? prev.filter(recipientId => recipientId !== id)
        : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedRecipients.length === filteredRecipients.length) {
      setSelectedRecipients([]);
    } else {
      setSelectedRecipients(filteredRecipients.map(r => r.id));
    }
  };

  const handleBulkAction = async (action: string) => {
    if (selectedRecipients.length === 0) return;
    
    try {
      if (action === "add") {
        // Add recipients to a message draft or recipient list
        toast.success(`${selectedRecipients.length} recipients added to message`);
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
            <Users className="h-5 w-5" />
            Recipients Management
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-4">
            <div className="flex-1">
              <Label htmlFor="search">Search Recipients</Label>
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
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
                <Plus className="h-4 w-4 mr-1" />
                Add to Message
              </Button>
              <Button size="sm" variant="outline" onClick={() => handleBulkAction("remove")}>
                <Trash2 className="h-4 w-4 mr-1" />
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
                    checked={selectedRecipients.length === filteredRecipients.length && filteredRecipients.length > 0}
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
                      onCheckedChange={() => handleSelectRecipient(recipient.id)}
                    />
                  </TableCell>
                  <TableCell className="font-medium">{recipient.name}</TableCell>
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
                      <p className="text-xs text-muted-foreground">{recipient.email}</p>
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
              <Plus className="h-4 w-4 mr-2" />
              Add New Recipient
            </Button>
            <Button variant="outline">
              <Filter className="h-4 w-4 mr-2" />
              Advanced Filters
            </Button>
            <Button variant="outline">
              <Users className="h-4 w-4 mr-2" />
              Import Recipients
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
