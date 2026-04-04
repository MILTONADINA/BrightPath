import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { TransferRequest } from "@/lib/api/platform";
import { Box } from "@mui/material";

interface TransferRequestHistoryProps {
  requests: TransferRequest[];
}

export function TransferRequestHistory({ requests }: TransferRequestHistoryProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Request History</CardTitle>
        <CardDescription>Previously reviewed transfer requests</CardDescription>
      </CardHeader>
      <CardContent>
        {requests.length === 0 ? (
          <Box component="p" sx={{ color: 'text.secondary', textAlign: 'center', py: 2 }}>
            No request history
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {requests.map((request) => (
              <Box
                key={request.id}
                sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}
              >
                <div>
                  <Box component="p" sx={{ fontWeight: 500 }}>{request.tenant_name}</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {request.to_principal.full_name}
                  </Box>
                </div>
                <Badge
                  variant={
                    request.status === "approved" ? "default" : "destructive"
                  }
                >
                  {request.status}
                </Badge>
              </Box>
            ))}
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
