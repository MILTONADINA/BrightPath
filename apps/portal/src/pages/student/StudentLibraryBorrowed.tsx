/**
 * StudentLibraryBorrowed - Borrowed books list with stats summary
 */

import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ErrorIcon from "@mui/icons-material/Error";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import WarningIcon from "@mui/icons-material/Warning";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Box from "@mui/material/Box";
import { format, isPast, parseISO } from "date-fns";
import type { BorrowedBook, BorrowedStats, DueStatus } from "./hooks/useStudentLibrary";

// ─── Props ───────────────────────────────────────────────────────────────────

export interface BorrowedBooksListProps {
  borrowedBooks: BorrowedBook[] | undefined;
  borrowedStats: BorrowedStats;
  getDueStatus: (dueDate: string) => DueStatus;
}

// ─── Component ───────────────────────────────────────────────────────────────

export function BorrowedBooksList({
  borrowedBooks,
  borrowedStats,
  getDueStatus,
}: BorrowedBooksListProps) {
  return (
    <>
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
    </>
  );
}
