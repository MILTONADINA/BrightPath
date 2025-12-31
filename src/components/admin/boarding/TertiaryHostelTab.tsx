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
        <div className="grid gap-6">
            {/* Stats Cards */}
            <div className="grid gap-4 md:grid-cols-3">
                <Card className="p-6">
                    <h3 className="text-sm font-medium text-muted-foreground">Total Hostels</h3>
                    <p className="text-2xl font-bold mt-2">{hostels?.length || 0}</p>
                </Card>
                <Card className="p-6">
                    <h3 className="text-sm font-medium text-muted-foreground">Total Rooms</h3>
                    <p className="text-2xl font-bold mt-2">-</p>
                </Card>
                <Card className="p-6">
                    <h3 className="text-sm font-medium text-muted-foreground">Unpaid Mess Bills</h3>
                    <p className="text-2xl font-bold mt-2">
                        {messBills?.filter(b => b.payment_status !== 'paid').length || 0}
                    </p>
                </Card>
            </div>

            {/* Hostels List */}
            <Card className="p-6">
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-lg font-semibold">University Hostels</h2>
                    <Button>
                        <AddIcon className="h-4 w-4 mr-2" />
                        Add Hostel
                    </Button>
                </div>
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
                                <TableCell className="font-medium">{hostel.hostel_name}</TableCell>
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
            <Card className="p-6">
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-lg font-semibold">Recent Mess Bills</h2>
                    <Button variant="outline">Generate Bills</Button>
                </div>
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
        </div>
    );
}
