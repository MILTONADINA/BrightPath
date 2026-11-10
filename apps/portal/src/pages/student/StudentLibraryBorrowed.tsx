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
import { alpha } from "@mui/material/styles";
import type { BorrowedBook, BorrowedStats, DueStatus } from "./hooks/useStudentLibrary";
import { formatDbDate } from "@/lib/db-calendar-date";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { compareExactMoney } from "@/lib/exact-money";
import {  } from "@mui/material";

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
  const { formatCurrency } = useTenantConfig();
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
            sx={
              borrowedStats.overdue > 0
                ? { borderColor: 'error.main' }
                : undefined
            }
          >
            <CardHeader sx={{ pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <WarningIcon sx={{ fontSize: 16 }} />
                Overdue Items
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Box
                sx={{
                  fontSize: '1.5rem',
                  fontWeight: 700,
                  color: borrowedStats.overdue > 0 ? 'error.main' : undefined,
                }}
              >
                {borrowedStats.overdue}
              </Box>
            </CardContent>
          </Card>
          <Card
            sx={
              compareExactMoney(borrowedStats.totalFines, "0.00") === 1
                ? { borderColor: 'warning.main' }
                : undefined
            }
          >
            <CardHeader sx={{ pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <AttachMoneyIcon sx={{ fontSize: 16 }} />
                Outstanding Fines
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Box
                sx={{
                  fontSize: '1.5rem',
                  fontWeight: 700,
                  color: compareExactMoney(borrowedStats.totalFines, "0.00") === 1 ? 'warning.dark' : undefined,
                }}
              >
                {formatCurrency(borrowedStats.totalFines)}
              </Box>
            </CardContent>
          </Card>
        </Box>
      )}

      {/* Borrowed Books List */}
      {borrowedBooks && borrowedBooks.length > 0 ? (
        <Box sx={{ display: 'grid', gap: 2 }}>
          {borrowedBooks.map((transaction) => {
            const dueStatus = getDueStatus(transaction.due_date);
            const isOverdue = dueStatus.variant === "destructive";

            return (
              <Card
                key={transaction.id}
                sx={isOverdue ? { borderColor: 'error.main' } : undefined}
              >
                <CardContent sx={{ pt: 3 }}>
                  <Box sx={{ display: 'flex', gap: 2 }}>
                    {transaction.book?.cover_url ? (
                      <Box sx={{  flexShrink: 0 ,  width: '80px', height: '112px', bgcolor: 'action.hover', borderRadius: 1, overflow: 'hidden'  }}>
                        <Box component="img"
                          src={transaction.book.cover_url}
                          alt={transaction.book.title}
                          sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      </Box>
                    ) : (
                      <Box sx={{ width: '80px', height: '112px', borderRadius: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <MenuBookIcon sx={{ fontSize: 32, color: (t) => alpha(t.palette.primary.main, 0.4) }} />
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
                          <CalendarTodayIcon sx={{ fontSize: 16 }} />
                          <span>
                            Issued:{" "}
                            {formatDbDate(transaction.issue_date, "MMM d, yyyy")}
                          </span>
                        </Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          <AccessTimeIcon sx={{ fontSize: 16 }} />
                          <Badge variant={dueStatus.variant}>
                            {dueStatus.text}
                          </Badge>
                        </Box>
                      </Box>
                      {transaction.fine_amount &&
                        compareExactMoney(transaction.fine_amount, "0.00") === 1 && (
                          <Box sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 0.5, color: 'error.main', fontSize: '0.875rem' }}>
                            <ErrorIcon sx={{ fontSize: 16 }} />
                            <span>
                              Fine: {formatCurrency(transaction.fine_amount)}
                            </span>
                          </Box>
                        )}
                      {isOverdue && (
                        <Box sx={{ mt: 1, p: 1, borderRadius: '6px', color: 'error.main', fontSize: '0.875rem' }}>
                          <WarningIcon sx={{ fontSize: 16, display: 'inline', mr: 0.5 }} />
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
            <MenuBookIcon sx={{ fontSize: 48, mx: 'auto', mb: 2, opacity: 0.5, display: 'block' }} />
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
