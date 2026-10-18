import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import BusinessIcon from "@mui/icons-material/Business";
import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchNetworks } from "@/lib/api/platform";

/**
 * /platform/networks/:id — network detail (the "Manage" action from the
 * networks list). Previously a dead-end (audit F-010). Reads the network from
 * the networks list so it shows real data already available to the client.
 * Per-network institution management has no backend yet, so that section shows
 * an honest "not yet available" state rather than fabricated rows.
 */
export default function NetworkDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const networksQuery = useQuery({
    queryKey: ["platform-networks"],
    queryFn: () => fetchNetworks(),
  });

  const network = networksQuery.data?.find((n) => n.id === id);
  const memberCount = network?.tenant_ids?.length ?? 0;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
        <Button variant="ghost" size="icon" onClick={() => { void navigate("/platform/networks"); /* navigate result is handled by the router */ }} aria-label="Back to networks">
          <ArrowBackIcon sx={{ height: 16, width: 16 }} />
        </Button>
        <Box>
          <Box component="h1" sx={{ fontSize: "1.875rem", fontWeight: 700 }}>
            {networksQuery.isLoading ? "Loading…" : network?.name || "Network"}
          </Box>
          <Box component="p" sx={{ color: "text.secondary" }}>Network management</Box>
        </Box>
      </Box>

      {networksQuery.isError && (
        <Card>
          <CardContent sx={{ p: 4, textAlign: "center", color: "error.main" }}>
            Could not load networks. {(networksQuery.error as Error)?.message || "Please try again."}
            <Box sx={{ mt: 2 }}>
              <Button variant="outline" onClick={() => { void networksQuery.refetch(); /* TanStack refetch/invalidate resolves instead of rejecting by default */ }}>Retry</Button>
            </Box>
          </CardContent>
        </Card>
      )}

      {networksQuery.isLoading && <Skeleton sx={{ height: 140, width: "100%" }} />}

      {!networksQuery.isLoading && !networksQuery.isError && !network && (
        <Card>
          <CardContent sx={{ p: 4, textAlign: "center", color: "text.secondary" }}>
            This network was not found. It may have been removed.
            <Box sx={{ mt: 2 }}>
              <Button variant="outline" onClick={() => { void navigate("/platform/networks"); /* navigate result is handled by the router */ }}>Back to networks</Button>
            </Box>
          </CardContent>
        </Card>
      )}

      {network && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Overview</CardTitle>
              <CardDescription>Summary of this network</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(3, 1fr)" } }}>
                <Box>
                  <Box sx={{ fontSize: "0.75rem", color: "text.secondary", textTransform: "uppercase" }}>Name</Box>
                  <Box sx={{ fontWeight: 500, mt: 0.5 }}>{network.name}</Box>
                </Box>
                <Box>
                  <Box sx={{ fontSize: "0.75rem", color: "text.secondary", textTransform: "uppercase" }}>Institutions</Box>
                  <Box sx={{ fontWeight: 500, mt: 0.5 }}>{memberCount}</Box>
                </Box>
                <Box>
                  <Box sx={{ fontSize: "0.75rem", color: "text.secondary", textTransform: "uppercase" }}>Created</Box>
                  <Box sx={{ fontWeight: 500, mt: 0.5 }}>{network.created_at?.slice(0, 10) || "—"}</Box>
                </Box>
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Institutions</CardTitle>
              <CardDescription>Schools that belong to this network</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", py: 5, textAlign: "center", color: "text.secondary" }}>
                <BusinessIcon sx={{ height: 40, width: 40, mb: 1.5, opacity: 0.5 }} />
                <Box component="p" sx={{ m: 0 }}>
                  {memberCount > 0
                    ? `${memberCount} institution${memberCount === 1 ? "" : "s"} are linked to this network.`
                    : "No institutions are linked to this network yet."}
                </Box>
                <Box component="p" sx={{ mt: 0.5, fontSize: "0.875rem" }}>
                  Per-institution management for networks is not yet available.
                </Box>
              </Box>
            </CardContent>
          </Card>
        </>
      )}
    </Box>
  );
}
