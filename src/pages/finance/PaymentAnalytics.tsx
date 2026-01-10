/**
 * Payment Analytics
 * Track payment metrics and revenue trends
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import PaymentIcon from "@mui/icons-material/Payment";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { usePaymentAnalytics } from "@/hooks/usePaymentAnalytics";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { useTranslation } from "react-i18next";

export default function PaymentAnalytics() {
  const { t } = useTranslation('pages');
  const { data: metrics, isLoading, error: metricsError } = usePaymentAnalytics();
  const { formatCurrency, error } = useTenantConfig();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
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
  return (
    <div className="space-y-6">
      <PageHeader
        title="Payment Analytics"
        description="Track payment metrics and revenue trends"
      />

      {/* Summary Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <PaymentIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(metrics?.total_revenue || 0)}
            </div>
            <p className="text-xs text-muted-foreground">Last 30 days</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Transactions</CardTitle>
            <TrendingUpIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {metrics?.total_transactions?.toLocaleString() || 0}
            </div>
            <p className="text-xs text-muted-foreground">Total processed</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {metrics?.success_rate?.toFixed(1) || 0}%
            </div>
            <p className="text-xs text-muted-foreground">Successful payments</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Failed</CardTitle>
            <ErrorIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">
              {metrics?.failed_transactions || 0}
            </div>
            <p className="text-xs text-muted-foreground">Failed transactions</p>
          </CardContent>
        </Card>
      </div>

      {/* Gateway Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>Payment Gateways</CardTitle>
          <CardDescription>Revenue breakdown by payment method</CardDescription>
        </CardHeader>
        <CardContent>
          {metrics?.by_gateway && metrics.by_gateway.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Gateway</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                  <TableHead className="text-center">Transactions</TableHead>
                  <TableHead className="text-center">Success Rate</TableHead>
                  <TableHead className="text-right">Avg. Value</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {metrics.by_gateway.map((gateway, index) => (
                  <TableRow key={gateway.gateway_name + index}>
                    <TableCell className="font-medium capitalize">
                      {gateway.gateway_name}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(gateway.revenue)}
                    </TableCell>
                    <TableCell className="text-center">
                      {gateway.transaction_count}
                    </TableCell>
                    <TableCell className="text-center">
                      <span
                        className={
                          gateway.success_rate >= 90
                            ? "text-green-600"
                            : gateway.success_rate >= 70
                            ? "text-yellow-600"
                            : "text-red-600"
                        }
                      >
                        {gateway.success_rate.toFixed(1)}%
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(gateway.avg_transaction_value)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <PaymentIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>No payment data available</p>
              <p className="text-sm mt-2">
                Payment transactions will appear here once processed
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Trend */}
      {metrics?.trend && metrics.trend.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Daily Trend</CardTitle>
            <CardDescription>Revenue and transactions over time</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                  <TableHead className="text-center">Transactions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {metrics.trend.slice(-10).map((day) => (
                  <TableRow key={day.date}>
                    <TableCell>{day.date}</TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(day.revenue)}
                    </TableCell>
                    <TableCell className="text-center">{day.transactions}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
