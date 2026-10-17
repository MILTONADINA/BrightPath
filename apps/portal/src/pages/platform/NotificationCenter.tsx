/**
 * Notification Center
 * Platform Admin - Centralized view of all platform notifications sent
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";
import NotificationsIcon from "@mui/icons-material/Notifications";
import EmailIcon from "@mui/icons-material/Email";
import SmsIcon from "@mui/icons-material/Sms";
import CampaignIcon from "@mui/icons-material/Campaign";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DashboardLayout } from "@/components/DashboardLayout";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { formatDistanceToNow } from "date-fns";
import { usePlatformNotifications } from "@/hooks/usePlatformNotifications";

import Box from "@mui/material/Box";



export default function NotificationCenter() {
  const [filterType, setFilterType] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Fetch notifications
  const { data, isLoading, error } = usePlatformNotifications();

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "email": return <EmailIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />;
      case "sms": return <SmsIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
      case "push": return <CampaignIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />;
      default: return <NotificationsIcon sx={{ height: 16, width: 16 }} />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "opened": return <Badge sx={{ bgcolor: 'success.light', color: 'success.main' }}>Opened</Badge>;
      case "delivered": return <Badge variant="default">Delivered</Badge>;
      case "sent": return <Badge variant="secondary">Sent</Badge>;
      case "failed": return <Badge variant="destructive">Failed</Badge>;
      default: return null;
    }
  };

  const filteredNotifications = data?.notifications.filter(n => {
    if (filterType !== "all" && n.type !== filterType) return false;
    if (filterStatus !== "all" && n.status !== filterStatus) return false;
    if (searchQuery && !n.subject.toLowerCase().includes(searchQuery.toLowerCase()) && !n.recipient.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress size={32} />
        </Box>
      </DashboardLayout>
    );
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  if (!data?.available) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Notification Delivery Analytics</Box>
          <Card>
            <CardHeader><CardTitle>Telemetry unavailable</CardTitle></CardHeader>
            <CardContent>
              <Box sx={{ color: 'text.secondary' }}>{data?.unavailableReason}</Box>
            </CardContent>
          </Card>
        </Box>
      </DashboardLayout>
    );
  }
  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Notification Center</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            View all platform notifications sent
          </Box>
        </div>

        {/* Stats */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Sent</CardTitle>
              <NotificationsIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{data?.totalSent}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Delivered</CardTitle>
              <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{data?.delivered}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Opened</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{data?.opened}</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                {data?.totalSent ? ((data.opened / data.totalSent) * 100).toFixed(1) : 0}% open rate
              </Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Failed</CardTitle>
              <ErrorIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{data?.failed}</Box>
            </CardContent>
          </Card>
        </Box>

        {/* Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Notifications (Last 7 Days)</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ height: '250px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data?.dailyStats}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="emails" stroke="#6366f1" name="Emails" />
                  <Line type="monotone" dataKey="sms" stroke="#22c55e" name="SMS" />
                  <Line type="monotone" dataKey="push" stroke="#a855f7" name="Push" />
                </LineChart>
              </ResponsiveContainer>
            </Box>
          </CardContent>
        </Card>

        {/* Filters */}
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Input
            placeholder="Search..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            sx={{ maxWidth: 'xs' }}
          />
          <Select value={filterType} onValueChange={setFilterType}>
            <SelectTrigger sx={{ width: 128 }}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="email">Email</SelectItem>
              <SelectItem value="sms">SMS</SelectItem>
              <SelectItem value="push">Push</SelectItem>
              <SelectItem value="in-app">In-App</SelectItem>
            </SelectContent>
          </Select>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger sx={{ width: 128 }}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="sent">Sent</SelectItem>
              <SelectItem value="delivered">Delivered</SelectItem>
              <SelectItem value="opened">Opened</SelectItem>
              <SelectItem value="failed">Failed</SelectItem>
            </SelectContent>
          </Select>
        </Box>

        {/* Notifications Table */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Notifications</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Recipient</TableHead>
                  <TableHead>Tenant</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Sent</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(!filteredNotifications || filteredNotifications.length === 0) && (
                  <TableRow>
                    <TableCell colSpan={6} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                      No notifications sent yet
                    </TableCell>
                  </TableRow>
                )}
                {filteredNotifications?.map((notif) => (
                  <TableRow key={notif.id}>
                    <TableCell>{getTypeIcon(notif.type)}</TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{notif.subject}</TableCell>
                    <TableCell sx={{ fontSize: '0.875rem' }}>{notif.recipient}</TableCell>
                    <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{notif.tenant_name || "-"}</TableCell>
                    <TableCell>
                      {getStatusBadge(notif.status)}
                      {notif.error_message && (
                        <Box sx={{ fontSize: '0.75rem', color: 'red.600' }}>{notif.error_message}</Box>
                      )}
                    </TableCell>
                    <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {formatDistanceToNow(new Date(notif.sent_at), { addSuffix: true })}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </Box>
    </DashboardLayout>
  );
}
