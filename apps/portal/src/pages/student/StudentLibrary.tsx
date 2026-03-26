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
import { studentPortalService } from "@/lib/api/student-portal";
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
import Box from "@mui/material/Box";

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

interface _ResourceAccess {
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
  const _queryClient = useQueryClient();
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
  // Fetch student ID (using profile service)
  const { data: studentData } = useQuery({
    queryKey: ["student-id", user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      return studentPortalService.getStudentProfile(user.id);
    },
    enabled: !!user?.id,
  });

  const studentId = studentData?.id;

  // Fetch borrowed books
  const { data: borrowedBooks, isLoading: loadingBorrowed } = useQuery({
    queryKey: ["student-borrowed-books", studentId],
    queryFn: async () => {
      if (!studentId || !profile?.tenant_id) return [];

      const transactions = await studentPortalService.getBorrowedBooks(studentId, profile.tenant_id);

      // Fetch book details for each transaction
      const withBooks = await Promise.all(
        transactions.map(async (transaction) => {
          const { data: bookData } = await studentPortalService.getBookDetails(transaction.book_id);
          return { ...transaction, book: bookData } as BorrowedBook;
        })
      );

      return withBooks;
    },
    enabled: !!studentId && !!profile?.tenant_id,
  });

  const trackAccess = useMutation({
    mutationFn: async (_data: { resourceId: string; resourceType: string }) => {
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
        return <DescriptionIcon sx={{ height: 16, width: 16 }} />;
      case "video":
        return <VideocamIcon sx={{ height: 16, width: 16 }} />;
      default:
        return <InsertDriveFileIcon sx={{ height: 16, width: 16 }} />;
    }
  };

  // Calculate borrowed books stats
  const borrowedStats = useMemo(() => {
    if (!borrowedBooks) return { total: 0, overdue: 0, totalFines: 0 };
    const _now = new Date();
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
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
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
          <TabsTrigger value="browse" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <MenuBookIcon sx={{ height: 16, width: 16 }} />
            Physical Books
          </TabsTrigger>
          <TabsTrigger value="digital" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <DescriptionIcon sx={{ height: 16, width: 16 }} />
            Digital Resources
            {digitalResources.length > 0 && (
              <Badge variant="secondary" sx={{ ml: 0.5 }}>
                {digitalResources.length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="borrowed" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <MenuBookIcon sx={{ height: 16, width: 16 }} />
            My Borrowed
            {borrowedBooks && borrowedBooks.length > 0 && (
              <Badge
                variant={
                  borrowedStats.overdue > 0 ? "destructive" : "secondary"
                }
                sx={{ ml: 0.5 }}
              >
                {borrowedBooks.length}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* Browse Physical Books Tab */}
        <TabsContent value="browse" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {/* Search and Filters */}
          <Card>
            <CardContent sx={{ pt: 3 }}>
              <Box sx={{ flexDirection: { md: 'row' } ,  display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ position: 'relative', flex: 1 }}>
                  <SearchIcon className="top-1/2 transform -translate-y-1/2" sx={{ position: 'absolute', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
                  <Input
                    placeholder="Search by title, author, or ISBN..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    sx={{ pl: 5 }}
                  />
                </Box>
                <Select
                  value={categoryFilter}
                  onValueChange={setCategoryFilter}
                >
                  <SelectTrigger sx={{ width: { md: '200px' } }}>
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
              </Box>
            </CardContent>
          </Card>

          {/* Results */}
          <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
            {filteredBooks.length}{" "}
            {filteredBooks.length === 1 ? "book" : "books"} found
          </Box>

          {/* Book Grid */}
          {filteredBooks.length > 0 ? (
            <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
              {filteredBooks.map((book) => (
                <Card
                  key={book.id}
                  className="hover:shadow-md transition-shadow" sx={{ cursor: 'pointer' }}
                  onClick={() => openBookDetail(book)}
                >
                  <CardHeader sx={{ pb: 1 }}>
                    {book.cover_url ? (
                      <Box sx={{ width: '100%', bgcolor: 'action.hover', borderRadius: '6px', overflow: 'hidden', mb: 1.5 }}>
                        <img
                          src={book.cover_url}
                          alt={book.title}
                          sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      </Box>
                    ) : (
                      <Box sx={{ width: '100%', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 1.5 }}>
                        <MenuBookIcon className="text-primary/40" sx={{ height: 48, width: 48 }} />
                      </Box>
                    )}
                    <CardTitle className="line-clamp-2" sx={{ fontSize: '1rem' }}>
                      {book.title}
                    </CardTitle>
                    <CardDescription className="line-clamp-1">
                      {book.author ||
                        book.authors?.join(", ") ||
                        "Unknown Author"}
                    </CardDescription>
                  </CardHeader>
                  <CardFooter sx={{ pt: 0 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                      {book.category && (
                        <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
                          {book.category}
                        </Badge>
                      )}
                      <Badge
                        variant={book.is_available ? "default" : "secondary"}
                      >
                        {book.is_available ? "Available" : "Unavailable"}
                      </Badge>
                    </Box>
                  </CardFooter>
                </Card>
              ))}
            </Box>
          ) : (
            <Card>
              <CardContent sx={{ py: 6, textAlign: 'center' }}>
                <MenuBookIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                <Box component="p" sx={{ color: 'text.secondary' }}>
                  {searchQuery || categoryFilter !== "all"
                    ? "No books match your search"
                    : "No books available"}
                </Box>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Digital Resources Tab */}
        <TabsContent value="digital" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {/* Search and Filters */}
          <Card>
            <CardContent sx={{ pt: 3 }}>
              <Box sx={{ flexDirection: { md: 'row' } ,  display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ position: 'relative', flex: 1 }}>
                  <SearchIcon className="top-1/2 transform -translate-y-1/2" sx={{ position: 'absolute', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
                  <Input
                    placeholder="Search digital resources..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    sx={{ pl: 5 }}
                  />
                </Box>
                <Select
                  value={resourceTypeFilter}
                  onValueChange={setResourceTypeFilter}
                >
                  <SelectTrigger sx={{ width: { md: '200px' } }}>
                    <SelectValue placeholder="Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    <SelectItem value="pdf">PDF Documents</SelectItem>
                    <SelectItem value="ebook">E-Books</SelectItem>
                    <SelectItem value="video">Videos</SelectItem>
                  </SelectContent>
                </Select>
              </Box>
            </CardContent>
          </Card>

          {/* Digital Resources Grid */}
          {filteredBooks.length > 0 ? (
            <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
              {filteredBooks.map((resource) => (
                <Card
                  key={resource.id}
                  className="hover:shadow-md transition-shadow"
                >
                  <CardHeader>
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                      <Box sx={{ p: 1.5, borderRadius: '8px' }}>
                        {getResourceIcon(resource.resource_type)}
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <CardTitle className="line-clamp-2" sx={{ fontSize: '1rem' }}>
                          {resource.title}
                        </CardTitle>
                        <CardDescription className="line-clamp-1">
                          {resource.author ||
                            resource.authors?.join(", ") ||
                            "Unknown Author"}
                        </CardDescription>
                      </Box>
                    </Box>
                  </CardHeader>
                  <CardContent>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Badge variant="outline">
                        {resource.resource_type?.toUpperCase() || "DOCUMENT"}
                      </Badge>
                      <Button size="sm" onClick={() => openResource(resource)}>
                        <OpenInNewIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                        Open
                      </Button>
                    </Box>
                  </CardContent>
                </Card>
              ))}
            </Box>
          ) : (
            <Card>
              <CardContent sx={{ py: 6, textAlign: 'center' }}>
                <DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                <Box component="p" sx={{ color: 'text.secondary' }}>
                  No digital resources available
                </Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 1 }}>
                  Digital books, PDFs, and videos will appear here
                </Box>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Borrowed Books Tab */}
        <TabsContent value="borrowed" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {/* Stats Summary */}
          {borrowedBooks && borrowedBooks.length > 0 && (
            <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
              <Card>
                <CardHeader sx={{ pb: 1 }}>
                  <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                    Currently Borrowed
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                    {borrowedStats.total}
                  </Box>
                </CardContent>
              </Card>
              <Card
                className={
                  borrowedStats.overdue > 0 ? "border-destructive" : ""
                }
              >
                <CardHeader sx={{ pb: 1 }}>
                  <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <WarningIcon sx={{ height: 16, width: 16 }} />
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
                <CardHeader sx={{ pb: 1 }}>
                  <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <AttachMoneyIcon sx={{ height: 16, width: 16 }} />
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
            </Box>
          )}

          {/* Borrowed Books List */}
          {borrowedBooks && borrowedBooks.length > 0 ? (
            <Box sx={{ display: 'grid', gap: 2 }}>
              {borrowedBooks.map((transaction) => {
                const dueStatus = getDueStatus(transaction.due_date);
                const isOverdue = isPast(new Date(transaction.due_date));

                return (
                  <Card
                    key={transaction.id}
                    className={isOverdue ? "border-destructive" : ""}
                  >
                    <CardContent sx={{ pt: 3 }}>
                      <Box sx={{ display: 'flex', gap: 2 }}>
                        {transaction.book?.cover_url ? (
                          <Box sx={{  flexShrink: 0 ,  width: '80px', height: '112px', bgcolor: 'action.hover', borderRadius: 1, overflow: 'hidden'  }}>
                            <img
                              src={transaction.book.cover_url}
                              alt={transaction.book.title}
                              sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            />
                          </Box>
                        ) : (
                          <Box sx={{ width: '80px', height: '112px', borderRadius: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            <MenuBookIcon className="text-primary/40" sx={{ height: 32, width: 32 }} />
                          </Box>
                        )}
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Box component="h3" sx={{ fontWeight: 600, fontSize: '1.125rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {transaction.book?.title || "Unknown Book"}
                          </Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>
                            {transaction.book?.author ||
                              transaction.book?.authors?.join(", ") ||
                              "Unknown Author"}
                          </Box>
                          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, fontSize: '0.875rem' }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: 'text.secondary' }}>
                              <CalendarTodayIcon sx={{ height: 16, width: 16 }} />
                              <span>
                                Issued:{" "}
                                {format(
                                  parseISO(transaction.issue_date),
                                  "MMM d, yyyy"
                                )}
                              </span>
                            </Box>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                              <AccessTimeIcon sx={{ height: 16, width: 16 }} />
                              <Badge variant={dueStatus.variant}>
                                {dueStatus.text}
                              </Badge>
                            </Box>
                          </Box>
                          {transaction.fine_amount &&
                            transaction.fine_amount > 0 && (
                              <Box sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 0.5, color: 'error.main', fontSize: '0.875rem' }}>
                                <ErrorIcon sx={{ height: 16, width: 16 }} />
                                <span>
                                  Fine: ${transaction.fine_amount.toFixed(2)}
                                </span>
                              </Box>
                            )}
                          {isOverdue && (
                            <Box sx={{ mt: 1, p: 1, borderRadius: '6px', color: 'error.main', fontSize: '0.875rem' }}>
                              <WarningIcon sx={{ height: 16, width: 16, display: 'inline', mr: 0.5 }} />
                              Please return this book to the library immediately
                              to avoid additional fines.
                            </Box>
                          )}
                        </Box>
                      </Box>
                    </CardContent>
                  </Card>
                );
              })}
            </Box>
          ) : (
            <Card>
              <CardContent sx={{ py: 6, textAlign: 'center' }}>
                <MenuBookIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                <Box component="p" sx={{ color: 'text.secondary' }}>
                  You haven't borrowed any books
                </Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 1 }}>
                  Visit the library to borrow physical books
                </Box>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Book Detail Dialog */}
      <Dialog open={detailDialogOpen} onOpenChange={setDetailDialogOpen}>
        <DialogContent sx={{ maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
          {selectedBook && (
            <>
              <DialogHeader>
                <DialogTitle sx={{ fontSize: '1.25rem' }}>
                  {selectedBook.title}
                </DialogTitle>
                <DialogDescription>
                  {selectedBook.author ||
                    selectedBook.authors?.join(", ") ||
                    "Unknown Author"}
                </DialogDescription>
              </DialogHeader>
              <Box sx={{ display: 'grid', gap: 3, py: 2 }}>
                <div>
                  {selectedBook.cover_url ? (
                    <Box sx={{ width: '100%', bgcolor: 'action.hover', borderRadius: '8px', overflow: 'hidden' }}>
                      <img
                        src={selectedBook.cover_url}
                        alt={selectedBook.title}
                        sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    </Box>
                  ) : (
                    <Box sx={{ width: '100%', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <MenuBookIcon className="text-primary/40" sx={{ height: 64, width: 64 }} />
                    </Box>
                  )}
                </div>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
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
                  </Box>

                  {selectedBook.description && (
                    <div>
                      <Box component="h4" sx={{ fontWeight: 500, mb: 0.5 }}>Description</Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {selectedBook.description}
                      </Box>
                    </div>
                  )}

                  <Box sx={{ display: 'grid', gap: 1, fontSize: '0.875rem' }}>
                    {selectedBook.publisher && (
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <PersonIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                        <Box component="span" sx={{ color: 'text.secondary' }}>
                          Publisher:
                        </Box>
                        <span>{selectedBook.publisher}</span>
                      </Box>
                    )}
                    {selectedBook.publication_year && (
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                        <Box component="span" sx={{ color: 'text.secondary' }}>Year:</Box>
                        <span>{selectedBook.publication_year}</span>
                      </Box>
                    )}
                    {selectedBook.isbn && (
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <DescriptionIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                        <Box component="span" sx={{ color: 'text.secondary' }}>ISBN:</Box>
                        <span>{selectedBook.isbn}</span>
                      </Box>
                    )}
                    {selectedBook.location && (
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <PlaceIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                        <Box component="span" sx={{ color: 'text.secondary' }}>Location:</Box>
                        <span>{selectedBook.location}</span>
                      </Box>
                    )}
                  </Box>

                  {selectedBook.category && (
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, pt: 1 }}>
                      <Badge variant="outline">{selectedBook.category}</Badge>
                    </Box>
                  )}

                  <Box sx={{ pt: 2, borderTop: 1, borderColor: 'divider' }}>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      <CheckCircleIcon sx={{ height: 16, width: 16, display: 'inline', mr: 0.5 }} />
                      Visit the library to borrow this book
                    </Box>
                  </Box>
                </Box>
              </Box>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Resource Viewer Dialog */}
      <Dialog open={resourceViewerOpen} onOpenChange={setResourceViewerOpen}>
        <DialogContent sx={{ maxWidth: '4xl', maxHeight: '90vh' }}>
          {viewingResource && (
            <>
              <DialogHeader>
                <DialogTitle>{viewingResource.title}</DialogTitle>
                <DialogDescription>
                  {viewingResource.resource_type?.toUpperCase()} Resource
                </DialogDescription>
              </DialogHeader>
              <Box sx={{ py: 2 }}>
                {viewingResource.resource_type === "pdf" ||
                viewingResource.resource_type === "ebook" ? (
                  viewingResource.resource_url ? (
                    <iframe
                      src={viewingResource.resource_url}
                      sx={{ width: '100%', height: '60vh', border: 1, borderColor: 'divider', borderRadius: 2 }}
                      title={viewingResource.title}
                    />
                  ) : (
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', bgcolor: 'action.hover', borderRadius: '8px' }}>
                      <Box sx={{ textAlign: 'center' }}>
                        <DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                        <Box component="p" sx={{ color: 'text.secondary' }}>
                          PDF viewer placeholder
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 1 }}>
                          Resource URL not available
                        </Box>
                      </Box>
                    </Box>
                  )
                ) : viewingResource.resource_type === "video" ? (
                  viewingResource.resource_url ? (
                    <VideocamIcon
                      src={viewingResource.resource_url}
                      controls
                      aria-label={viewingResource.title || "Video resource"}
                      sx={{ width: '100%', borderRadius: 2 }}
                    />
                  ) : (
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', bgcolor: 'action.hover', borderRadius: '8px' }}>
                      <Box sx={{ textAlign: 'center' }}>
                        <VideocamIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                        <Box component="p" sx={{ color: 'text.secondary' }}>
                          Video player placeholder
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 1 }}>
                          Resource URL not available
                        </Box>
                      </Box>
                    </Box>
                  )
                ) : (
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', bgcolor: 'action.hover', borderRadius: '8px' }}>
                    <Box sx={{ textAlign: 'center' }}>
                      <InsertDriveFileIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                      <Box component="p" sx={{ color: 'text.secondary' }}>
                        Unknown resource type
                      </Box>
                      {viewingResource.resource_url && (
                        <Button
                          sx={{ mt: 2 }}
                          onClick={() =>
                            window.open(viewingResource.resource_url!, "_blank")
                          }
                        >
                          <OpenInNewIcon sx={{ height: 16, width: 16, mr: 1 }} />
                          Open in New Tab
                        </Button>
                      )}
                    </Box>
                  </Box>
                )}
              </Box>
            </>
          )}
        </DialogContent>
      </Dialog>
    </Box>
  );
}
