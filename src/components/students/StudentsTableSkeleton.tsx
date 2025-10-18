import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface StudentsTableSkeletonProps {
  isMobile?: boolean;
  count?: number;
}

export function StudentsTableSkeleton({ isMobile, count = 5 }: StudentsTableSkeletonProps) {
  if (isMobile) {
    return (
      <div className="space-y-2 sm:space-y-3">
        {Array.from({ length: count }).map((_, i) => (
          <Card key={i} className="p-3 sm:p-4 animate-pulse">
            <div className="flex items-start gap-2 sm:gap-3">
              <Skeleton className="h-6 w-6 sm:h-5 sm:w-5 rounded" />
              <div className="flex-1 space-y-2 sm:space-y-3">
                <div className="flex items-start justify-between">
                  <div className="space-y-1.5 sm:space-y-2 flex-1">
                    <Skeleton className="h-5 sm:h-5 w-3/4" />
                    <Skeleton className="h-4 sm:h-4 w-1/2" />
                  </div>
                  <Skeleton className="h-6 sm:h-6 w-16 sm:w-16 rounded-full" />
                </div>
                <div className="space-y-1.5 sm:space-y-2">
                  <Skeleton className="h-4 sm:h-4 w-full" />
                  <Skeleton className="h-4 sm:h-4 w-full" />
                  <Skeleton className="h-4 sm:h-4 w-2/3" />
                </div>
                <div className="flex gap-1.5 sm:gap-2">
                  <Skeleton className="h-11 sm:h-10 flex-1" />
                  <Skeleton className="h-11 sm:h-10 flex-1" />
                  <Skeleton className="h-11 sm:h-10 w-11 sm:w-10" />
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="border rounded-lg">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead><Skeleton className="h-4 w-24" /></TableHead>
            <TableHead><Skeleton className="h-4 w-32" /></TableHead>
            <TableHead><Skeleton className="h-4 w-40" /></TableHead>
            <TableHead><Skeleton className="h-4 w-32" /></TableHead>
            <TableHead><Skeleton className="h-4 w-24" /></TableHead>
            <TableHead><Skeleton className="h-4 w-20" /></TableHead>
            <TableHead className="text-right"><Skeleton className="h-4 w-20 ml-auto" /></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: count }).map((_, i) => (
            <TableRow key={i}>
              <TableCell><Skeleton className="h-4 w-24" /></TableCell>
              <TableCell><Skeleton className="h-4 w-32" /></TableCell>
              <TableCell><Skeleton className="h-4 w-40" /></TableCell>
              <TableCell><Skeleton className="h-4 w-28" /></TableCell>
              <TableCell><Skeleton className="h-4 w-20" /></TableCell>
              <TableCell><Skeleton className="h-6 w-16 rounded-full" /></TableCell>
              <TableCell>
                <div className="flex justify-end gap-1 sm:gap-2">
                  <Skeleton className="h-9 w-9 sm:h-8 sm:w-8" />
                  <Skeleton className="h-9 w-9 sm:h-8 sm:w-8" />
                  <Skeleton className="h-9 w-9 sm:h-8 sm:w-8" />
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
