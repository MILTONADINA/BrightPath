import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  MenuBook as MenuBookIcon,
  Warning as WarningIcon,
  AttachMoney as AttachMoneyIcon,
  CalendarToday as CalendarTodayIcon,
  AccessTime as AccessTimeIcon,
  Error as ErrorIcon,
} from "@mui/icons-material";
import { BorrowedBook } from "./types";
import { Box } from "@mui/material";
import { formatDbDate } from "@/lib/db-calendar-date";
import {
  calendarDayDistance,
  isPastDueDay,
  tenantToday,
} from "@/lib/date/tenant-day";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { compareExactMoney } from "@/lib/exact-money";

interface BorrowedStats {
  total: number;
  overdue: number;
  totalFines: string;
}

interface BorrowedBooksTabProps {
  borrowedBooks: BorrowedBook[] | null;
  borrowedStats: BorrowedStats;
}

export function BorrowedBooksTab({ borrowedBooks, borrowedStats }: BorrowedBooksTabProps) {
  const { locale, formatCurrency } = useTenantConfig();
  const today = tenantToday(locale.timezone);
  const getDueStatus = (dueDate: string) => {
    const diff = calendarDayDistance(today, dueDate);

    if (isPastDueDay(dueDate, today)) {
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
      text: formatDbDate(dueDate, "MMM d, yyyy"),
      variant: "outline" as const,
      urgent: false,
    };
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Stats Summary */}
      {borrowedBooks && borrowedBooks.length > 0 && (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}>
          <Card>
            <CardHeader sx={{ pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                Currently Borrowed
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{borrowedStats.total}</Box>
            </CardContent>
          </Card>
          <Card
            sx={borrowedStats.overdue > 0 ? { borderColor: 'error.main' } : {}}
          >
            <CardHeader sx={{ pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <WarningIcon sx={{ height: 16, width: 16 }} />
                Overdue Items
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: borrowedStats.overdue > 0 ? 'error.main' : 'inherit' }}>
                {borrowedStats.overdue}
              </Box>
            </CardContent>
          </Card>
          <Card
            sx={compareExactMoney(borrowedStats.totalFines, "0.00") === 1 ? { borderColor: 'warning.main' } : {}}
          >
            <CardHeader sx={{ pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <AttachMoneyIcon sx={{ height: 16, width: 16 }} />
                Outstanding Fines
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: compareExactMoney(borrowedStats.totalFines, "0.00") === 1 ? 'warning.dark' : 'inherit' }}>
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
            const isOverdue = isPastDueDay(transaction.due_date, today);

            return (
              <Card
                key={transaction.id}
                sx={isOverdue ? { borderColor: 'error.main' } : {}}
              >
                <CardContent sx={{ pt: 3 }}>
                  <Box sx={{ display: 'flex', gap: 2 }}>
                    {transaction.book?.cover_url ? (
                      <Box sx={{ width: 80, height: 112, bgcolor: 'grey.100', borderRadius: 1, overflow: 'hidden', flexShrink: 0 }}>
                        <Box component="img"
                          src={transaction.book.cover_url}
                          alt={transaction.book.title}
                          sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      </Box>
                    ) : (
                      <Box sx={{ width: 80, height: 112, borderRadius: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, background: 'linear-gradient(to bottom right, rgba(var(--mui-palette-primary-mainChannel) / 0.2), rgba(var(--mui-palette-primary-mainChannel) / 0.05))' }}>
                        <MenuBookIcon sx={{ height: 32, width: 32, color: 'primary.main', opacity: 0.4 }} />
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
                            {formatDbDate(transaction.issue_date, "MMM d, yyyy")}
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
                        compareExactMoney(transaction.fine_amount, "0.00") === 1 && (
                          <Box sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 0.5, color: 'error.main', fontSize: '0.875rem' }}>
                            <ErrorIcon sx={{ height: 16, width: 16 }} />
                            <span>
                              Fine: {formatCurrency(transaction.fine_amount)}
                            </span>
                          </Box>
                        )}
                      {isOverdue && (
                        <Box sx={{ mt: 1, p: 1, borderRadius: 1, color: 'error.main', fontSize: '0.875rem', bgcolor: 'error.light', opacity: 0.9 }}>
                          <WarningIcon sx={{ height: 16, width: 16, display: 'inline', mr: 0.5 }} />
                          Please return this book to the library immediately to
                          avoid additional fines.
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
    </Box>
  );
}
