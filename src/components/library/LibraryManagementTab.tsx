import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus, Search, BookOpen, Users, Calendar, AlertCircle } from "lucide-react";
import { AddBookDialog } from "./AddBookDialog";
import { IssueBookDialog } from "./IssueBookDialog";

export function LibraryManagementTab() {
  const [addBookOpen, setAddBookOpen] = useState(false);
  const [issueBookOpen, setIssueBookOpen] = useState(false);

  // Mock data
  const libraryStats = {
    totalBooks: 2450,
    availableBooks: 1823,
    issuedBooks: 627,
    overdueBooks: 43,
  };

  const books = [
    {
      id: "1",
      title: "Mathematics for Secondary Schools",
      author: "John K. Muthoni",
      isbn: "978-9966-25-123-4",
      category: "Textbook",
      quantity: 50,
      available: 32,
      issued: 18,
    },
    {
      id: "2",
      title: "Things Fall Apart",
      author: "Chinua Achebe",
      isbn: "978-0-385-47454-2",
      category: "Literature",
      quantity: 30,
      available: 12,
      issued: 18,
    },
    {
      id: "3",
      title: "Chemistry Practical Guide",
      author: "Sarah Akinyi",
      isbn: "978-9966-25-456-7",
      category: "Science",
      quantity: 25,
      available: 20,
      issued: 5,
    },
  ];

  const recentIssues = [
    {
      id: "1",
      student: "John Kamau",
      admissionNumber: "2024/001",
      book: "Mathematics for Secondary Schools",
      issueDate: "2024-01-10",
      dueDate: "2024-01-24",
      status: "active",
    },
    {
      id: "2",
      student: "Sarah Wanjiku",
      admissionNumber: "2024/002",
      book: "Things Fall Apart",
      issueDate: "2024-01-05",
      dueDate: "2024-01-19",
      status: "overdue",
    },
  ];

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active":
        return "default";
      case "overdue":
        return "destructive";
      case "returned":
        return "secondary";
      default:
        return "outline";
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Library Management</h2>
          <p className="text-muted-foreground">
            Manage books, track borrowing, and monitor returns
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setIssueBookOpen(true)}>
            <Calendar className="h-4 w-4 mr-2" />
            Issue Book
          </Button>
          <Button onClick={() => setAddBookOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Add Book
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Books</p>
                <p className="text-2xl font-bold mt-1">{libraryStats.totalBooks}</p>
              </div>
              <BookOpen className="h-8 w-8 text-primary" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Available</p>
                <p className="text-2xl font-bold text-success mt-1">
                  {libraryStats.availableBooks}
                </p>
              </div>
              <BookOpen className="h-8 w-8 text-success" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Issued</p>
                <p className="text-2xl font-bold text-warning mt-1">
                  {libraryStats.issuedBooks}
                </p>
              </div>
              <Users className="h-8 w-8 text-warning" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Overdue</p>
                <p className="text-2xl font-bold text-destructive mt-1">
                  {libraryStats.overdueBooks}
                </p>
              </div>
              <AlertCircle className="h-8 w-8 text-destructive" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Books Inventory */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Books Inventory</CardTitle>
              <CardDescription>All books in the library collection</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Search books..." className="pl-8 w-64" />
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Author</TableHead>
                <TableHead>ISBN</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Available</TableHead>
                <TableHead>Issued</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {books.map((book) => (
                <TableRow key={book.id}>
                  <TableCell className="font-medium">{book.title}</TableCell>
                  <TableCell>{book.author}</TableCell>
                  <TableCell>{book.isbn}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{book.category}</Badge>
                  </TableCell>
                  <TableCell>{book.quantity}</TableCell>
                  <TableCell>
                    <span className="text-success font-medium">{book.available}</span>
                  </TableCell>
                  <TableCell>
                    <span className="text-warning font-medium">{book.issued}</span>
                  </TableCell>
                  <TableCell>
                    <Button variant="ghost" size="sm">
                      Issue
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Recent Issues */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Book Issues</CardTitle>
          <CardDescription>Latest book borrowing records</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Book</TableHead>
                <TableHead>Issue Date</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentIssues.map((issue) => (
                <TableRow key={issue.id}>
                  <TableCell>
                    <div>
                      <p className="font-medium">{issue.student}</p>
                      <p className="text-sm text-muted-foreground">
                        {issue.admissionNumber}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell>{issue.book}</TableCell>
                  <TableCell>{issue.issueDate}</TableCell>
                  <TableCell>{issue.dueDate}</TableCell>
                  <TableCell>
                    <Badge variant={getStatusColor(issue.status)}>{issue.status}</Badge>
                  </TableCell>
                  <TableCell>
                    <Button variant="outline" size="sm">
                      Return
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <AddBookDialog open={addBookOpen} onOpenChange={setAddBookOpen} />
      <IssueBookDialog open={issueBookOpen} onOpenChange={setIssueBookOpen} />
    </div>
  );
}
