/**
 * Student Library Page - Orchestrator
 * Browse books, digital resources, view borrowed items with due dates and fines
 */

import MenuBookIcon from "@mui/icons-material/MenuBook";
import DescriptionIcon from "@mui/icons-material/Description";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Box from "@mui/material/Box";

import { useStudentLibrary } from "./hooks/useStudentLibrary";
import type { LibraryTab } from "./hooks/useStudentLibrary";
import { PhysicalBooksSearch, DigitalResourcesSearch } from "./StudentLibrarySearch";
import { PhysicalBookGrid, DigitalResourceGrid } from "./StudentLibraryGrid";
import { BorrowedBooksList } from "./StudentLibraryBorrowed";
import { BookDetailDialog, ResourceViewerDialog } from "./StudentLibraryDetail";

export default function StudentLibrary() {
  const {
    searchQuery,
    setSearchQuery,
    categoryFilter,
    setCategoryFilter,
    resourceTypeFilter,
    setResourceTypeFilter,
    selectedBook,
    detailDialogOpen,
    setDetailDialogOpen,
    resourceViewerOpen,
    setResourceViewerOpen,
    viewingResource,
    activeTab,
    setActiveTab,
    filteredBooks,
    digitalResources,
    borrowedBooks,
    categories,
    borrowedStats,
    isLoading,
    openBookDetail,
    openResource,
    getDueStatus,
  } = useStudentLibrary();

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

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as LibraryTab)}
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
                variant={borrowedStats.overdue > 0 ? "destructive" : "secondary"}
                sx={{ ml: 0.5 }}
              >
                {borrowedBooks.length}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* Browse Physical Books Tab */}
        <TabsContent value="browse" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <PhysicalBooksSearch
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            categoryFilter={categoryFilter}
            onCategoryChange={setCategoryFilter}
            categories={categories}
          />
          <PhysicalBookGrid
            books={filteredBooks}
            searchQuery={searchQuery}
            categoryFilter={categoryFilter}
            onBookClick={openBookDetail}
          />
        </TabsContent>

        {/* Digital Resources Tab */}
        <TabsContent value="digital" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <DigitalResourcesSearch
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            resourceTypeFilter={resourceTypeFilter}
            onResourceTypeChange={setResourceTypeFilter}
          />
          <DigitalResourceGrid
            resources={filteredBooks}
            onOpenResource={openResource}
          />
        </TabsContent>

        {/* Borrowed Books Tab */}
        <TabsContent value="borrowed" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <BorrowedBooksList
            borrowedBooks={borrowedBooks}
            borrowedStats={borrowedStats}
            getDueStatus={getDueStatus}
          />
        </TabsContent>
      </Tabs>

      {/* Dialogs */}
      <BookDetailDialog
        open={detailDialogOpen}
        onOpenChange={setDetailDialogOpen}
        book={selectedBook}
      />
      <ResourceViewerDialog
        open={resourceViewerOpen}
        onOpenChange={setResourceViewerOpen}
        resource={viewingResource}
      />
    </Box>
  );
}
