import type { ReactNode } from "react";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BusinessIcon from "@mui/icons-material/Business";
import DescriptionIcon from "@mui/icons-material/Description";
import TimelineIcon from "@mui/icons-material/Timeline";
import { useQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Skeleton from "@mui/material/Skeleton";
import { backendApi } from "@/lib/backend-api";
import {
  fetchActivePlanInstances,
  fetchPlanTemplates,
  fetchUpgradeRequests,
} from "@/lib/api/owner";
import { fetchNetworkMetrics } from "@/lib/api/owner/network-and-analytics";
import { formatCurrency } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface OwnerOrganization {
  id: string;
}

const cardHeaderSx = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 0,
  pb: { md: 1 },
} as const;

const iconSx = {
  height: { md: 16 },
  width: { md: 16 },
  color: "text.secondary",
} as const;

const valueSx = {
  fontSize: { xs: "2.25rem", md: "1.5rem" },
  fontWeight: 700,
} as const;

const captionSx = {
  fontSize: { md: "0.75rem" },
  color: "text.secondary",
  mt: { sm: 0.5 },
} as const;

function StatCard({
  title,
  icon,
  value,
  caption,
  isLoading,
}: {
  title: string;
  icon: ReactNode;
  value: ReactNode;
  caption?: string;
  isLoading: boolean;
}) {
  return (
    <Card>
      <CardHeader sx={cardHeaderSx}>
        <CardTitle sx={{ fontSize: { md: "0.875rem" }, fontWeight: 500 }}>
          {title}
        </CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton variant="text" width={80} sx={{ fontSize: "2.25rem" }} />
        ) : (
          <Box sx={valueSx}>{value}</Box>
        )}
        {caption ? (
          <Box component="p" sx={captionSx}>
            {caption}
          </Box>
        ) : null}
      </CardContent>
    </Card>
  );
}

/**
 * Owner Console Quick Stats — every figure is fetched from the same backend
 * sources the tabs use (no hardcoded/mock values). Cards show a skeleton while
 * loading and render real zero/empty states.
 */
export function OwnerQuickStats() {
  const orgsQuery = useQuery<OwnerOrganization[]>({
    queryKey: ["owner-customer-organizations"],
    queryFn: async () => {
      const { data } = await backendApi.get<OwnerOrganization[]>(
        "/owner/customer-organizations",
      );
      return data;
    },
  });

  const plansQuery = useQuery({
    queryKey: ["owner-active-plan-instances"],
    queryFn: () => fetchActivePlanInstances(),
  });

  const templatesQuery = useQuery({
    queryKey: ["plan-templates"],
    queryFn: () => fetchPlanTemplates(),
  });

  const metricsQuery = useQuery({
    queryKey: ["owner-network-metrics"],
    queryFn: () => fetchNetworkMetrics(),
  });

  const requestsQuery = useQuery({
    queryKey: ["upgrade-requests"],
    queryFn: () => fetchUpgradeRequests(),
  });

  const orgCount = orgsQuery.data?.length ?? 0;
  const activePlanCount = plansQuery.data?.length ?? 0;
  const templateCount = templatesQuery.data?.length ?? 0;
  const revenue = metricsQuery.data?.total_revenue ?? "0.00";
  const revenueCurrency = metricsQuery.data?.currency ?? null;
  const pendingCount =
    requestsQuery.data?.filter((r) => r.status === "pending").length ?? 0;

  return (
    <Box
      sx={{
        display: "grid",
        gap: { xs: 3, md: 2 },
        gridTemplateColumns: {
          xs: "repeat(2, minmax(0, 1fr))",
          md: "repeat(4, 1fr)",
        },
      }}
    >
      <StatCard
        title="Organizations"
        icon={<BusinessIcon sx={iconSx} />}
        value={orgCount}
        caption={`${orgCount === 1 ? "1 organization" : `${orgCount} organizations`} in network`}
        isLoading={orgsQuery.isLoading}
      />
      <StatCard
        title="Active Plans"
        icon={<DescriptionIcon sx={iconSx} />}
        value={activePlanCount}
        caption={`${templateCount} template${templateCount === 1 ? "" : "s"} available`}
        isLoading={plansQuery.isLoading || templatesQuery.isLoading}
      />
      <StatCard
        title="Monthly Revenue"
        icon={<AttachMoneyIcon sx={iconSx} />}
        value={
          revenueCurrency
            ? formatCurrency(revenue, revenueCurrency)
            : "Currency unavailable"
        }
        isLoading={metricsQuery.isLoading}
      />
      <StatCard
        title="Pending Requests"
        icon={<TimelineIcon sx={iconSx} />}
        value={pendingCount}
        caption={pendingCount > 0 ? "Require attention" : "None pending"}
        isLoading={requestsQuery.isLoading}
      />
    </Box>
  );
}
