/**
 * Loading Skeleton Components
 * 
 * Provides skeleton screens for better perceived performance
 */

import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardHeader, CardContent } from '@/components/ui/card';
import { Box } from "@mui/material";

export function StudentCardSkeleton() {
    return (
        <Card>
            <CardHeader>
                <Skeleton sx={{ height: 24, width: '75%' }} />
                <Skeleton sx={{ height: 16, width: '50%', mt: 1 }} />
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Skeleton sx={{ height: 16, width: '100%' }} />
                <Skeleton sx={{ height: 16, width: '83%' }} />
                <Skeleton sx={{ height: 16, width: '67%' }} />
            </CardContent>
        </Card>
    );
}

export function StudentListSkeleton() {
    return (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { lg: 'repeat(3, 1fr)' } }}>
            {Array.from({ length: 6 }).map((_, i) => (
                <StudentCardSkeleton key={`skeleton-${i}`} />
            ))}
        </Box>
    );
}

export function TableSkeleton({ rows = 5, columns = 4 }) {
    return (
        <Box sx={{ borderRadius: 1, border: 1, borderColor: 'divider' }}>
            <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
                <Skeleton sx={{ height: 40, width: '100%' }} />
            </Box>
            {Array.from({ length: rows }).map((_, i) => (
                <Box key={`row-${i}`} sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 2, borderBottom: i === rows - 1 ? 0 : 1, borderColor: 'divider' }}>
                    {Array.from({ length: columns }).map((_, j) => (
                        <Skeleton key={`col-${j}`} sx={{ height: 32, flex: 1 }} />
                    ))}
                </Box>
            ))}
        </Box>
    );
}

export function DashboardSkeleton() {
    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {/* Header */}
            <div>
                <Skeleton sx={{ height: 32, width: 256 }} />
                <Skeleton sx={{ height: 16, width: 384, mt: 1 }} />
            </div>

            {/* Stats Cards */}
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { lg: 'repeat(4, 1fr)' } }}>
                {Array.from({ length: 4 }).map((_, i) => (
                    <Card key={`stat-${i}`}>
                        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                            <Skeleton sx={{ height: 16, width: 96 }} />
                            <Skeleton sx={{ height: 16, width: 16, borderRadius: '50%' }} />
                        </CardHeader>
                        <CardContent>
                            <Skeleton sx={{ height: 32, width: 64 }} />
                            <Skeleton sx={{ height: 12, width: 128, mt: 1 }} />
                        </CardContent>
                    </Card>
                ))}
            </Box>

            {/* Charts */}
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
                <Card>
                    <CardHeader>
                        <Skeleton sx={{ height: 24, width: 192 }} />
                    </CardHeader>
                    <CardContent>
                        <Skeleton sx={{ height: '300px', width: '100%' }} />
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <Skeleton sx={{ height: 24, width: 192 }} />
                    </CardHeader>
                    <CardContent>
                        <Skeleton sx={{ height: '300px', width: '100%' }} />
                    </CardContent>
                </Card>
            </Box>

            {/* Table */}
            <Card>
                <CardHeader>
                    <Skeleton sx={{ height: 24, width: 128 }} />
                </CardHeader>
                <CardContent>
                    <TableSkeleton rows={8} columns={5} />
                </CardContent>
            </Card>
        </Box>
    );
}

export function FormSkeleton() {
    return (
        <Card>
            <CardHeader>
                <Skeleton sx={{ height: 24, width: 192 }} />
                <Skeleton sx={{ height: 16, width: '100%', mt: 1 }} />
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {Array.from({ length: 6 }).map((_, i) => (
                    <Box key={i} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Skeleton sx={{ height: 16, width: 96 }} />
                        <Skeleton sx={{ height: 40, width: '100%' }} />
                    </Box>
                ))}
                <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', mt: 3 }}>
                    <Skeleton sx={{ height: 40, width: 96 }} />
                    <Skeleton sx={{ height: 40, width: 96 }} />
                </Box>
            </CardContent>
        </Card>
    );
}

export function GradeCardSkeleton() {
    return (
        <Card>
            <CardHeader>
                <Skeleton sx={{ height: 20, width: 128 }} />
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {Array.from({ length: 5 }).map((_, i) => (
                    <Box key={i} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Skeleton sx={{ height: 16, width: 96 }} />
                        <Skeleton sx={{ height: 24, width: 48 }} />
                    </Box>
                ))}
            </CardContent>
        </Card>
    );
}

export function AttendanceCalendarSkeleton() {
    return (
        <Card>
            <CardHeader>
                <Skeleton sx={{ height: 24, width: 192 }} />
            </CardHeader>
            <CardContent>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 1 }}>
                    {Array.from({ length: 35 }).map((_, i) => (
                        <Skeleton key={i} sx={{ height: 40, width: '100%' }} />
                    ))}
                </Box>
            </CardContent>
        </Card>
    );
}

export function InvoiceSkeleton() {
    return (
        <Card>
            <CardHeader>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Skeleton sx={{ height: 24, width: 128 }} />
                        <Skeleton sx={{ height: 16, width: 96 }} />
                    </Box>
                    <Skeleton sx={{ height: 32, width: 80 }} />
                </Box>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <TableSkeleton rows={3} columns={4} />
                <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, width: 256 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                            <Skeleton sx={{ height: 16, width: 80 }} />
                            <Skeleton sx={{ height: 16, width: 96 }} />
                        </Box>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                            <Skeleton sx={{ height: 20, width: 64 }} />
                            <Skeleton sx={{ height: 20, width: 112 }} />
                        </Box>
                    </Box>
                </Box>
            </CardContent>
        </Card>
    );
}

export function PageSkeleton() {
    return (
        <Box sx={{ mx: 'auto', py: 3, display: 'flex', flexDirection: 'column', gap: 3, maxWidth: '1280px' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                    <Skeleton sx={{ height: 32, width: 256 }} />
                    <Skeleton sx={{ height: 16, width: 384 }} />
                </Box>
                <Skeleton sx={{ height: 40, width: 128 }} />
            </Box>
            <Skeleton sx={{ height: '600px', width: '100%', borderRadius: 2 }} />
        </Box>
    );
}
