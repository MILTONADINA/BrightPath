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
import { format, isPast, parseISO, differenceInDays } from "date-fns";
import { BorrowedBook } from "./types";

interface BorrowedStats {
  total: number;
  overdue: number;
  totalFines: number;
}

interface BorrowedBooksTabProps {
  borrowedBooks: BorrowedBook[] | null;
  borrowedStats: BorrowedStats;
}

export function BorrowedBooksTab({ borrowedBooks, borrowedStats }: BorrowedBooksTabProps) {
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

  return (
    <div className="space-y-6">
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
              <div className="text-2xl font-bold">{borrowedStats.total}</div>
            </CardContent>
          </Card>
          <Card
            className={borrowedStats.overdue > 0 ? "border-destructive" : ""}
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
            className={borrowedStats.totalFines > 0 ? "border-yellow-500" : ""}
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
                          Please return this book to the library immediately to
                          avoid additional fines.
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
    </div>
  );
}
