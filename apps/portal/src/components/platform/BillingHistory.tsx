import AddIcon from "@mui/icons-material/Add";
import Box from "@mui/material/Box";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { Database } from "@/integrations/supabase/types";

type AddonCatalog = Database["public"]["Tables"]["addon_catalog"]["Row"];

interface BillingHistoryProps {
  addons: AddonCatalog[] | undefined;
  onCreateAddon: () => void;
}

export function BillingHistory({ addons, onCreateAddon }: BillingHistoryProps) {
  return (
    <Card>
      <CardHeader
        sx={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div>
          <CardTitle>Add-ons</CardTitle>
          <CardDescription>
            Manage optional add-ons for subscriptions
          </CardDescription>
        </div>
        <Button onClick={onCreateAddon}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Create Add-on
        </Button>
      </CardHeader>
      <CardContent>
        <Box
          sx={{
            display: "grid",
            gap: 2,
            gridTemplateColumns: { lg: "repeat(3, 1fr)" },
          }}
        >
          {addons && addons.length > 0 ? (
            addons.map((addon: AddonCatalog) => (
              <Card key={addon.id}>
                <CardHeader>
                  <CardTitle sx={{ fontSize: "1.125rem" }}>
                    {addon.name}
                  </CardTitle>
                  <Badge>{addon.addon_type}</Badge>
                </CardHeader>
                <CardContent>
                  <Box
                    component="p"
                    sx={{
                      fontSize: "0.875rem",
                      color: "text.secondary",
                      mb: 2,
                    }}
                  >
                    {addon.description}
                  </Box>
                  <Box
                    sx={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 1,
                      fontSize: "0.875rem",
                    }}
                  >
                    <Box
                      sx={{ display: "flex", justifyContent: "space-between" }}
                    >
                      <Box component="span" sx={{ color: "text.secondary" }}>
                        Price:
                      </Box>
                      <Box component="span" sx={{ fontWeight: 600 }}>
                        {addon.currency} {addon.base_price}/{addon.billing_cycle}
                      </Box>
                    </Box>
                    {addon.unit && (
                      <Box
                        sx={{
                          display: "flex",
                          justifyContent: "space-between",
                        }}
                      >
                        <Box component="span" sx={{ color: "text.secondary" }}>
                          Unit:
                        </Box>
                        <span>{addon.unit}</span>
                      </Box>
                    )}
                  </Box>
                </CardContent>
              </Card>
            ))
          ) : (
            <Box
              component="p"
              sx={{
                gridColumn: "1 / -1",
                textAlign: "center",
                color: "text.secondary",
              }}
            >
              No add-ons yet. Create your first add-on!
            </Box>
          )}
        </Box>
      </CardContent>
    </Card>
  );
}
