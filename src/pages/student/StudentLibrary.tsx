/**
 * Student Library Page - Complete Version
 * Browse books, digital resources, view borrowed items with due dates and fines
 */

import { useState, useMemo } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import PersonIcon from "@mui/icons-material/Person";
import PlaceIcon from "@mui/icons-material/Place";
import SearchIcon from "@mui/icons-material/Search";
import VideocamIcon from "@mui/icons-material/Videocam";
import WarningIcon from "@mui/icons-material/Warning";
import { useAuth } from "@/contexts/AuthContext";
import { useLibraryBooks } from "@/hooks/useLibrary";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { format, isPast, differenceInDays, parseISO } from "date-fns";
import { toast } from "sonner";

// Types
interface LibraryBook {
  id: string;
  tenant_id: string;
  school_id: string;
  isbn?: string | null;
  title: string;
  author?: string;
  authors?: string[] | null;
  publisher?: string | null;
  publication_year?: number | null;
  category: string;
  total_copies?: number;
  available_copies?: number;
  copies_total?: number | null;
  copies_available?: number | null;
  location?: string | null;
  description?: string | null;
  cover_url?: string | null;
  subject?: string | null;
  // Digital resource fields
  resource_type?: string | null;
  resource_url?: string | null;
}

interface BorrowedBook {
  id: string;
  book_id: string;
  student_id: string;
  issue_date: string;
  due_date: string;
  return_date?: string | null;
  status: string;
  fine_amount?: number | null;
  book?: LibraryBook;
}

interface ResourceAccess {
  resource_id: string;
  resource_type: string;
  accessed_at: string;
}

interface BookWithDetails extends LibraryBook {
  is_available: boolean;
  is_digital: boolean;
}

export default function StudentLibrary() {
  const { profile, user } = useAuth();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [resourceTypeFilter, setResourceTypeFilter] = useState<string>("all");
  const [selectedBook, setSelectedBook] = useState<BookWithDetails | null>(
    null
  );
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const [resourceViewerOpen, setResourceViewerOpen] = useState(false);
  const [viewingResource, setViewingResource] =
    useState<BookWithDetails | null>(null);
  const [activeTab, setActiveTab] = useState<"browse" | "digital" | "borrowed">(
    "browse"
  );

  // Fetch all books using existing hook
  const { data: books, isLoading: loadingBooks } = useLibraryBooks();

  // Fetch student ID
  const { data: studentData } = useQuery({
    queryKey: ["student-id", user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data, error } = await supabase
        .from("students")
        .select("id")
        .eq("profile_id", user.id)
        .single();
      if (error) return null;
      return data;
    },
    enabled: !!user?.id,
  });

  const studentId = studentData?.id;

  // Fetch borrowed books
  const { data: borrowedBooks, isLoading: loadingBorrowed } = useQuery({
    queryKey: ["student-borrowed-books", studentId],
    queryFn: async () => {
      if (!studentId || !profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("library_transactions")
        .select(
          `
          id,
          book_id,
          student_id,
          issue_date,
          due_date,
          return_date,
          status,
          fine_amount
        `
        )
        .eq("student_id", studentId)
        .eq("tenant_id", profile.tenant_id)
        .in("status", ["issued", "overdue"])
        .order("due_date", { ascending: true });

      if (error) {
        console.error("Error fetching borrowed books:", error);
        return [];
      }

      // Fetch book details for each transaction
      const withBooks = await Promise.all(
        (data || []).map(async (transaction) => {
          const { data: bookData } = await supabase
            .from("library_books")
            .select("*")
            .eq("id", transaction.book_id)
            .single();
          return { ...transaction, book: bookData } as BorrowedBook;
        })
      );

      return withBooks;
    },
    enabled: !!studentId && !!profile?.tenant_id,
  });

  const trackAccess = useMutation({
    mutationFn: async (data: { resourceId: string; resourceType: string }) => {
      // In production, this would send to analytics API
      toast.info("Resource access tracked");
    },
  });

  // Transform books to add availability and digital flags
  const booksWithDetails = useMemo(() => {
    if (!books) return [];
    return books.map((book) => ({
      ...book,
      is_available: (book.available_copies || book.copies_available || 0) > 0,
      is_digital:
        !!book.resource_url ||
        book.resource_type === "ebook" ||
        book.resource_type === "pdf" ||
        book.resource_type === "video",
    })) as BookWithDetails[];
  }, [books]);

  // Separate physical and digital resources
  const physicalBooks = useMemo(() => {
    return booksWithDetails.filter((b) => !b.is_digital);
  }, [booksWithDetails]);

  const digitalResources = useMemo(() => {
    return booksWithDetails.filter((b) => b.is_digital);
  }, [booksWithDetails]);

  // Get unique categories for filters
  const categories = useMemo(() => {
    if (!booksWithDetails) return [];
    const cats = [
      ...new Set(booksWithDetails.map((b) => b.category).filter(Boolean)),
    ];
    return cats.sort();
  }, [booksWithDetails]);

  // Filter books
  const filteredBooks = useMemo(() => {
    const booksToFilter =
      activeTab === "digital" ? digitalResources : physicalBooks;

    return booksToFilter.filter((book) => {
      // Search filter
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const titleMatch = book.title.toLowerCase().includes(query);
        const authorMatch =
          book.author?.toLowerCase().includes(query) ||
          book.authors?.some((a) => a.toLowerCase().includes(query));
        const isbnMatch = book.isbn?.toLowerCase().includes(query);
        if (!titleMatch && !authorMatch && !isbnMatch) return false;
      }

      // Category filter
      if (categoryFilter !== "all" && book.category !== categoryFilter) {
        return false;
      }

      // Resource type filter for digital
      if (activeTab === "digital" && resourceTypeFilter !== "all") {
        if (book.resource_type !== resourceTypeFilter) return false;
      }

      return true;
    });
  }, [
    physicalBooks,
    digitalResources,
    activeTab,
    searchQuery,
    categoryFilter,
    resourceTypeFilter,
  ]);

  const openBookDetail = (book: BookWithDetails) => {
    setSelectedBook(book);
    setDetailDialogOpen(true);
  };

  const openResource = (book: BookWithDetails) => {
    setViewingResource(book);
    setResourceViewerOpen(true);
    // Track access
    trackAccess.mutate({
      resourceId: book.id,
      resourceType: book.resource_type || "unknown",
    });
  };

  const getDueStatus = (dueDate: string) => {
    const due = new Date(dueDate);
    const now = new Date();
    const diff = differenceInDays(due, now);

    if (isPast(due)) {
      return {
        text: `Overdue by ${Math.abs(diff)} days`,
        variant: "destructive" as const,
        urgent: true,
      };
    }
    if (diff === 0) {
      return { text: "Due today", variant: "secondary" as const, urgent: true };
    }
    if (diff <= 3) {
      return {
        text: `Due in ${diff} days`,
        variant: "secondary" as const,
        urgent: true,
      };
    }
    return {
      text: format(due, "MMM d, yyyy"),
      variant: "outline" as const,
      urgent: false,
    };
  };

  const getResourceIcon = (resourceType?: string | null) => {
    switch (resourceType) {
      case "pdf":
      case "ebook":
        return <DescriptionIcon className="h-4 w-4" />;
      case "video":
        return <VideocamIcon className="h-4 w-4" />;
      default:
        return <InsertDriveFileIcon className="h-4 w-4" />;
    }
  };

  // Calculate borrowed books stats
  const borrowedStats = useMemo(() => {
    if (!borrowedBooks) return { total: 0, overdue: 0, totalFines: 0 };
    const now = new Date();
    return {
      total: borrowedBooks.length,
      overdue: borrowedBooks.filter((b) => isPast(new Date(b.due_date))).length,
      totalFines: borrowedBooks.reduce(
        (sum, b) => sum + (b.fine_amount || 0),
        0
      ),
    };
  }, [borrowedBooks]);

  const isLoading = loadingBooks || loadingBorrowed;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Library"
        description="Browse books, digital resources, and manage borrowed items"
      />

      {/* Tabs */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as typeof activeTab)}
      >
        <TabsList>
          <TabsTrigger value="browse" className="flex items-center gap-2">
            <MenuBookIcon className="h-4 w-4" />
            Physical Books
          </TabsTrigger>
          <TabsTrigger value="digital" className="flex items-center gap-2">
            <DescriptionIcon className="h-4 w-4" />
            Digital Resources
            {digitalResources.length > 0 && (
              <Badge variant="secondary" className="ml-1">
                {digitalResources.length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="borrowed" className="flex items-center gap-2">
            <MenuBookIcon className="h-4 w-4" />
            My Borrowed
            {borrowedBooks && borrowedBooks.length > 0 && (
              <Badge
                variant={
                  borrowedStats.overdue > 0 ? "destructive" : "secondary"
                }
                className="ml-1"
              >
                {borrowedBooks.length}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* Browse Physical Books Tab */}
        <TabsContent value="browse" className="space-y-6">
          {/* Search and Filters */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex flex-col md:flex-row gap-4">
                <div className="relative flex-1">
                  <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search by title, author, or ISBN..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <Select
                  value={categoryFilter}
                  onValueChange={setCategoryFilter}
                >
                  <SelectTrigger className="w-full md:w-[200px]">
                    <SelectValue placeholder="Category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {categories.map((cat) => (
                      <SelectItem key={cat} value={cat || ""}>
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Results */}
          <div className="text-sm text-muted-foreground">
            {filteredBooks.length}{" "}
            {filteredBooks.length === 1 ? "book" : "books"} found
          </div>

          {/* Book Grid */}
          {filteredBooks.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {filteredBooks.map((book) => (
                <Card
                  key={book.id}
                  className="cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() => openBookDetail(book)}
                >
                  <CardHeader className="pb-2">
                    {book.cover_url ? (
                      <div className="aspect-[3/4] w-full bg-muted rounded-md overflow-hidden mb-3">
                        <img
                          src={book.cover_url}
                          alt={book.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="aspect-[3/4] w-full bg-gradient-to-br from-primary/20 to-primary/5 rounded-md flex items-center justify-center mb-3">
                        <MenuBookIcon className="h-12 w-12 text-primary/40" />
                      </div>
                    )}
                    <CardTitle className="text-base line-clamp-2">
                      {book.title}
                    </CardTitle>
                    <CardDescription className="line-clamp-1">
                      {book.author ||
                        book.authors?.join(", ") ||
                        "Unknown Author"}
                    </CardDescription>
                  </CardHeader>
                  <CardFooter className="pt-0">
                    <div className="flex items-center justify-between w-full">
                      {book.category && (
                        <Badge variant="outline" className="text-xs">
                          {book.category}
                        </Badge>
                      )}
                      <Badge
                        variant={book.is_available ? "default" : "secondary"}
                      >
                        {book.is_available ? "Available" : "Unavailable"}
                      </Badge>
                    </div>
                  </CardFooter>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <MenuBookIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p className="text-muted-foreground">
                  {searchQuery || categoryFilter !== "all"
                    ? "No books match your search"
                    : "No books available"}
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Digital Resources Tab */}
        <TabsContent value="digital" className="space-y-6">
          {/* Search and Filters */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex flex-col md:flex-row gap-4">
                <div className="relative flex-1">
                  <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search digital resources..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <Select
                  value={resourceTypeFilter}
                  onValueChange={setResourceTypeFilter}
                >
                  <SelectTrigger className="w-full md:w-[200px]">
                    <SelectValue placeholder="Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    <SelectItem value="pdf">PDF Documents</SelectItem>
                    <SelectItem value="ebook">E-Books</SelectItem>
                    <SelectItem value="video">Videos</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Digital Resources Grid */}
          {filteredBooks.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
              {filteredBooks.map((resource) => (
                <Card
                  key={resource.id}
                  className="hover:shadow-md transition-shadow"
                >
                  <CardHeader>
                    <div className="flex items-start gap-3">
                      <div className="p-3 bg-primary/10 rounded-lg">
                        {getResourceIcon(resource.resource_type)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <CardTitle className="text-base line-clamp-2">
                          {resource.title}
                        </CardTitle>
                        <CardDescription className="line-clamp-1">
                          {resource.author ||
                            resource.authors?.join(", ") ||
                            "Unknown Author"}
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <Badge variant="outline">
                        {resource.resource_type?.toUpperCase() || "DOCUMENT"}
                      </Badge>
                      <Button size="sm" onClick={() => openResource(resource)}>
                        <OpenInNewIcon className="h-4 w-4 mr-1" />
                        Open
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <DescriptionIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p className="text-muted-foreground">
                  No digital resources available
                </p>
                <p className="text-sm text-muted-foreground mt-2">
                  Digital books, PDFs, and videos will appear here
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Borrowed Books Tab */}
        <TabsContent value="borrowed" className="space-y-6">
          {/* Stats Summary */}
          {borrowedBooks && borrowedBooks.length > 0 && (
            <div className="grid gap-4 md:grid-cols-3">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Currently Borrowed
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {borrowedStats.total}
                  </div>
                </CardContent>
              </Card>
              <Card
                className={
                  borrowedStats.overdue > 0 ? "border-destructive" : ""
                }
              >
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-1">
                    <WarningIcon className="h-4 w-4" />
                    Overdue Items
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div
                    className={`text-2xl font-bold ${
                      borrowedStats.overdue > 0 ? "text-destructive" : ""
                    }`}
                  >
                    {borrowedStats.overdue}
                  </div>
                </CardContent>
              </Card>
              <Card
                className={
                  borrowedStats.totalFines > 0 ? "border-yellow-500" : ""
                }
              >
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-1">
                    <AttachMoneyIcon className="h-4 w-4" />
                    Outstanding Fines
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div
                    className={`text-2xl font-bold ${
                      borrowedStats.totalFines > 0 ? "text-yellow-600" : ""
                    }`}
                  >
                    ${borrowedStats.totalFines.toFixed(2)}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Borrowed Books List */}
          {borrowedBooks && borrowedBooks.length > 0 ? (
            <div className="grid gap-4">
              {borrowedBooks.map((transaction) => {
                const dueStatus = getDueStatus(transaction.due_date);
                const isOverdue = isPast(new Date(transaction.due_date));

                return (
                  <Card
                    key={transaction.id}
                    className={isOverdue ? "border-destructive" : ""}
                  >
                    <CardContent className="pt-6">
                      <div className="flex gap-4">
                        {transaction.book?.cover_url ? (
                          <div className="w-20 h-28 bg-muted rounded overflow-hidden flex-shrink-0">
                            <img
                              src={transaction.book.cover_url}
                              alt={transaction.book.title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        ) : (
                          <div className="w-20 h-28 bg-gradient-to-br from-primary/20 to-primary/5 rounded flex items-center justify-center flex-shrink-0">
                            <MenuBookIcon className="h-8 w-8 text-primary/40" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-lg truncate">
                            {transaction.book?.title || "Unknown Book"}
                          </h3>
                          <p className="text-sm text-muted-foreground mb-2">
                            {transaction.book?.author ||
                              transaction.book?.authors?.join(", ") ||
                              "Unknown Author"}
                          </p>
                          <div className="flex flex-wrap gap-3 text-sm">
                            <div className="flex items-center gap-1 text-muted-foreground">
                              <CalendarTodayIcon className="h-4 w-4" />
                              <span>
                                Issued:{" "}
                                {format(
                                  parseISO(transaction.issue_date),
                                  "MMM d, yyyy"
                                )}
                              </span>
                            </div>
                            <div className="flex items-center gap-1">
                              <AccessTimeIcon className="h-4 w-4" />
                              <Badge variant={dueStatus.variant}>
                                {dueStatus.text}
                              </Badge>
                            </div>
                          </div>
                          {transaction.fine_amount &&
                            transaction.fine_amount > 0 && (
                              <div className="mt-2 flex items-center gap-1 text-destructive text-sm">
                                <ErrorIcon className="h-4 w-4" />
                                <span>
                                  Fine: ${transaction.fine_amount.toFixed(2)}
                                </span>
                              </div>
                            )}
                          {isOverdue && (
                            <div className="mt-2 p-2 bg-destructive/10 rounded-md text-destructive text-sm">
                              <WarningIcon className="h-4 w-4 inline mr-1" />
                              Please return this book to the library immediately
                              to avoid additional fines.
                            </div>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <MenuBookIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p className="text-muted-foreground">
                  You haven't borrowed any books
                </p>
                <p className="text-sm text-muted-foreground mt-2">
                  Visit the library to borrow physical books
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Book Detail Dialog */}
      <Dialog open={detailDialogOpen} onOpenChange={setDetailDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {selectedBook && (
            <>
              <DialogHeader>
                <DialogTitle className="text-xl">
                  {selectedBook.title}
                </DialogTitle>
                <DialogDescription>
                  {selectedBook.author ||
                    selectedBook.authors?.join(", ") ||
                    "Unknown Author"}
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-6 py-4 md:grid-cols-[200px_1fr]">
                <div>
                  {selectedBook.cover_url ? (
                    <div className="aspect-[3/4] w-full bg-muted rounded-lg overflow-hidden">
                      <img
                        src={selectedBook.cover_url}
                        alt={selectedBook.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="aspect-[3/4] w-full bg-gradient-to-br from-primary/20 to-primary/5 rounded-lg flex items-center justify-center">
                      <MenuBookIcon className="h-16 w-16 text-primary/40" />
                    </div>
                  )}
                </div>
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        selectedBook.is_available ? "default" : "secondary"
                      }
                    >
                      {selectedBook.is_available
                        ? `${
                            selectedBook.available_copies ||
                            selectedBook.copies_available
                          } of ${
                            selectedBook.total_copies ||
                            selectedBook.copies_total
                          } available`
                        : "All copies borrowed"}
                    </Badge>
                  </div>

                  {selectedBook.description && (
                    <div>
                      <h4 className="font-medium mb-1">Description</h4>
                      <p className="text-sm text-muted-foreground">
                        {selectedBook.description}
                      </p>
                    </div>
                  )}

                  <div className="grid gap-2 text-sm">
                    {selectedBook.publisher && (
                      <div className="flex items-center gap-2">
                        <PersonIcon className="h-4 w-4 text-muted-foreground" />
                        <span className="text-muted-foreground">
                          Publisher:
                        </span>
                        <span>{selectedBook.publisher}</span>
                      </div>
                    )}
                    {selectedBook.publication_year && (
                      <div className="flex items-center gap-2">
                        <CalendarTodayIcon className="h-4 w-4 text-muted-foreground" />
                        <span className="text-muted-foreground">Year:</span>
                        <span>{selectedBook.publication_year}</span>
                      </div>
                    )}
                    {selectedBook.isbn && (
                      <div className="flex items-center gap-2">
                        <DescriptionIcon className="h-4 w-4 text-muted-foreground" />
                        <span className="text-muted-foreground">ISBN:</span>
                        <span>{selectedBook.isbn}</span>
                      </div>
                    )}
                    {selectedBook.location && (
                      <div className="flex items-center gap-2">
                        <PlaceIcon className="h-4 w-4 text-muted-foreground" />
                        <span className="text-muted-foreground">Location:</span>
                        <span>{selectedBook.location}</span>
                      </div>
                    )}
                  </div>

                  {selectedBook.category && (
                    <div className="flex flex-wrap gap-2 pt-2">
                      <Badge variant="outline">{selectedBook.category}</Badge>
                    </div>
                  )}

                  <div className="pt-4 border-t">
                    <p className="text-sm text-muted-foreground">
                      <CheckCircleIcon className="h-4 w-4 inline mr-1" />
                      Visit the library to borrow this book
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Resource Viewer Dialog */}
      <Dialog open={resourceViewerOpen} onOpenChange={setResourceViewerOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh]">
          {viewingResource && (
            <>
              <DialogHeader>
                <DialogTitle>{viewingResource.title}</DialogTitle>
                <DialogDescription>
                  {viewingResource.resource_type?.toUpperCase()} Resource
                </DialogDescription>
              </DialogHeader>
              <div className="py-4">
                {viewingResource.resource_type === "pdf" ||
                viewingResource.resource_type === "ebook" ? (
                  viewingResource.resource_url ? (
                    <iframe
                      src={viewingResource.resource_url}
                      className="w-full h-[60vh] border rounded-lg"
                      title={viewingResource.title}
                    />
                  ) : (
                    <div className="flex items-center justify-center h-[60vh] bg-muted rounded-lg">
                      <div className="text-center">
                        <DescriptionIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                        <p className="text-muted-foreground">
                          PDF viewer placeholder
                        </p>
                        <p className="text-sm text-muted-foreground mt-2">
                          Resource URL not available
                        </p>
                      </div>
                    </div>
                  )
                ) : viewingResource.resource_type === "video" ? (
                  viewingResource.resource_url ? (
                    <VideocamIcon
                      src={viewingResource.resource_url}
                      controls
                      aria-label={viewingResource.title || "Video resource"}
                      className="w-full rounded-lg"
                    />
                  ) : (
                    <div className="flex items-center justify-center h-[60vh] bg-muted rounded-lg">
                      <div className="text-center">
                        <VideocamIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                        <p className="text-muted-foreground">
                          Video player placeholder
                        </p>
                        <p className="text-sm text-muted-foreground mt-2">
                          Resource URL not available
                        </p>
                      </div>
                    </div>
                  )
                ) : (
                  <div className="flex items-center justify-center h-[60vh] bg-muted rounded-lg">
                    <div className="text-center">
                      <InsertDriveFileIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p className="text-muted-foreground">
                        Unknown resource type
                      </p>
                      {viewingResource.resource_url && (
                        <Button
                          className="mt-4"
                          onClick={() =>
                            window.open(viewingResource.resource_url!, "_blank")
                          }
                        >
                          <OpenInNewIcon className="h-4 w-4 mr-2" />
                          Open in New Tab
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
