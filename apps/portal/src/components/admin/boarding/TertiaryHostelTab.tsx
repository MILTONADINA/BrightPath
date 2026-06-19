import Box from "@mui/material/Box";
import { Card } from '@/components/ui/card';
import AddIcon from "@mui/icons-material/Add";
import { Button } from '@/components/ui/button';
import { useUniversityHostels, useMessBills } from '@/hooks/useBoarding';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';

export function TertiaryHostelTab() {
    const { data: hostels } = useUniversityHostels();
    const { data: messBills } = useMessBills();

    return (
        <Box sx={{ display: 'grid', gap: 3 }}>
            {/* Stats Cards */}
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' } }}>
                <Card sx={{ p: 3 }}>
                    <Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Total Hostels</Box>
                    <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, mt: 1 }}>{hostels?.length || 0}</Box>
                </Card>
                <Card sx={{ p: 3 }}>
                    <Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Total Rooms</Box>
                    <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, mt: 1 }}>-</Box>
                </Card>
                <Card sx={{ p: 3 }}>
                    <Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Unpaid Mess Bills</Box>
                    <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, mt: 1 }}>
                        {messBills?.filter(b => b.payment_status !== 'paid').length || 0}
                    </Box>
                </Card>
            </Box>

            {/* Hostels List */}
            <Card sx={{ p: 3 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Box component="h2" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>University Hostels</Box>
                    <Button disabled title="Hostel creation coming soon" aria-label="Add Hostel (coming soon)">
                        <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                        Add Hostel
                    </Button>
                </Box>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Hostel Name</TableHead>
                            <TableHead>Type</TableHead>
                            <TableHead>Capacity</TableHead>
                            <TableHead>Fee Structure</TableHead>
                            <TableHead>Status</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {hostels?.map((hostel) => (
                            <TableRow key={hostel.id}>
                                <TableCell sx={{ fontWeight: 500 }}>{hostel.hostel_name}</TableCell>
                                <TableCell>{hostel.hostel_type || '-'}</TableCell>
                                <TableCell>{hostel.total_capacity || '-'}</TableCell>
                                <TableCell>
                                    {hostel.fee_per_semester ? `KES ${hostel.fee_per_semester.toLocaleString()}` : '-'}
                                </TableCell>
                                <TableCell>
                                    <Badge variant={hostel.is_active ? 'default' : 'secondary'}>
                                        {hostel.is_active ? 'Active' : 'Inactive'}
                                    </Badge>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </Card>

            {/* Recent Mess Bills */}
            <Card sx={{ p: 3 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Box component="h2" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Recent Mess Bills</Box>
                    <Button variant="outline" disabled title="Mess bill generation coming soon" aria-label="Generate Bills (coming soon)">Generate Bills</Button>
                </Box>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Student</TableHead>
                            <TableHead>Month</TableHead>
                            <TableHead>Amount</TableHead>
                            <TableHead>Status</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {messBills?.slice(0, 10).map((bill) => (
                            <TableRow key={bill.id}>
                                <TableCell>Student Name</TableCell>
                                <TableCell>{bill.month}</TableCell>
                                <TableCell>KES {bill.amount.toLocaleString()}</TableCell>
                                <TableCell>
                                    <Badge variant={bill.payment_status === 'paid' ? 'default' : 'secondary'}>
                                        {bill.payment_status}
                                    </Badge>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </Card>
        </Box>
    );
}
