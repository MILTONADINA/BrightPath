/**
 * StudentLibraryGrid - Book grid/list displays for physical books
 * and digital resources
 */

import DescriptionIcon from "@mui/icons-material/Description";
import { onActivate } from "@/lib/a11y/activate";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import VideocamIcon from "@mui/icons-material/Videocam";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import Box from "@mui/material/Box";
import { alpha } from "@mui/material/styles";
import type { BookWithDetails } from "./hooks/useStudentLibrary";
import {  } from "@mui/material";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getResourceIcon(resourceType?: string | null) {
  switch (resourceType) {
    case "pdf":
    case "ebook":
      return <DescriptionIcon sx={{ fontSize: 16 }} />;
    case "video":
      return <VideocamIcon sx={{ fontSize: 16 }} />;
    default:
      return <InsertDriveFileIcon sx={{ fontSize: 16 }} />;
  }
}

// ─── Physical Book Grid ──────────────────────────────────────────────────────

export interface PhysicalBookGridProps {
  books: BookWithDetails[];
  searchQuery: string;
  categoryFilter: string;
  onBookClick: (book: BookWithDetails) => void;
}

export function PhysicalBookGrid({
  books,
  searchQuery,
  categoryFilter,
  onBookClick,
}: PhysicalBookGridProps) {
  return (
    <>
      <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
        {books.length} {books.length === 1 ? "book" : "books"} found
      </Box>

      {books.length > 0 ? (
        <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
          {books.map((book) => (
            <Card
              key={book.id}
              sx={{ cursor: 'pointer', transition: 'box-shadow .2s', '&:hover': { boxShadow: 3 } }}
              onClick={() => onBookClick(book)} role="button" tabIndex={0} onKeyDown={onActivate(() => { onBookClick(book) })}>
              <CardHeader sx={{ pb: 1 }}>
                {book.cover_url ? (
                  <Box sx={{ width: '100%', bgcolor: 'action.hover', borderRadius: '6px', overflow: 'hidden', mb: 1.5 }}>
                    <Box component="img"
                      src={book.cover_url}
                      alt={book.title}
                      sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  </Box>
                ) : (
                  <Box sx={{ width: '100%', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 1.5 }}>
                    <MenuBookIcon sx={{ fontSize: 48, color: (t) => alpha(t.palette.primary.main, 0.4) }} />
                  </Box>
                )}
                <CardTitle sx={{ fontSize: '1rem', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                  {book.title}
                </CardTitle>
                <CardDescription sx={{ display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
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
            <MenuBookIcon sx={{ fontSize: 48, mx: 'auto', mb: 2, opacity: 0.5, display: 'block' }} />
            <Box component="p" sx={{ color: 'text.secondary' }}>
              {searchQuery || categoryFilter !== "all"
                ? "No books match your search"
                : "No books available"}
            </Box>
          </CardContent>
        </Card>
      )}
    </>
  );
}

// ─── Digital Resources Grid ──────────────────────────────────────────────────

export interface DigitalResourceGridProps {
  resources: BookWithDetails[];
  onOpenResource: (book: BookWithDetails) => void;
}

export function DigitalResourceGrid({
  resources,
  onOpenResource,
}: DigitalResourceGridProps) {
  return resources.length > 0 ? (
    <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
      {resources.map((resource) => (
        <Card
          key={resource.id}
          sx={{ transition: 'box-shadow .2s', '&:hover': { boxShadow: 3 } }}
        >
          <CardHeader>
            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
              <Box sx={{ p: 1.5, borderRadius: '8px' }}>
                {getResourceIcon(resource.resource_type)}
              </Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <CardTitle sx={{ fontSize: '1rem', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                  {resource.title}
                </CardTitle>
                <CardDescription sx={{ display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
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
              <Button size="sm" onClick={() => onOpenResource(resource)}>
                <OpenInNewIcon sx={{ fontSize: 16, mr: 0.5 }} />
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
        <DescriptionIcon sx={{ fontSize: 48, mx: 'auto', mb: 2, opacity: 0.5, display: 'block' }} />
        <Box component="p" sx={{ color: 'text.secondary' }}>
          No digital resources available
        </Box>
        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 1 }}>
          Digital books, PDFs, and videos will appear here
        </Box>
      </CardContent>
    </Card>
  );
}
