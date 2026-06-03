import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import SwapHorizIcon from "@mui/icons-material/SwapHoriz";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import Box from "@mui/material/Box";

const TransferRequests = () => {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Principal Transfer Requests</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Create and track principal transfers between schools
          </Box>
        </div>
        <Button>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Create Request
        </Button>
      </Box>

      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <SwapHorizIcon sx={{ height: 20, width: 20 }} />
            Active Transfer Requests
          </CardTitle>
          <CardDescription>Requests awaiting platform approval</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
            <div>
              <Box component="h3" sx={{ fontWeight: 600 }}>Principal Transfer: Dr. Wanjiku</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Nairobi Campus → Mombasa Branch</Box>
            </div>
            <Badge variant="outline" sx={{ gap: 0.5 }}>
              <AccessTimeIcon sx={{ height: 12, width: 12 }} />
              Pending
            </Badge>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
};

export default TransferRequests;
