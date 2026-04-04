import DescriptionIcon from "@mui/icons-material/Description";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Box from "@mui/material/Box";
import { format } from "date-fns";
import type { ConsentRecordWithStudent } from "@/hooks/useParentalConsent";

interface ConsentType {
  key: string;
  title: string;
}

interface ConsentHistoryCardProps {
  consents: ConsentRecordWithStudent[] | undefined;
  isLoading: boolean;
  consentTypes: ConsentType[];
}

export function ConsentHistoryCard({ consents, isLoading, consentTypes }: ConsentHistoryCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <DescriptionIcon sx={{ height: 20, width: 20 }} />
          Consent History
        </CardTitle>
        <CardDescription>Timeline of consent changes</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Box sx={{ textAlign: 'center', py: 2, color: 'text.secondary' }}>Loading...</Box>
        ) : consents && consents.length > 0 ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {consents
              .filter((c) => c.granted_at || c.revoked_at)
              .sort((a, b) => {
                const dateA = new Date(a.granted_at || a.revoked_at || 0).getTime();
                const dateB = new Date(b.granted_at || b.revoked_at || 0).getTime();
                return dateB - dateA;
              })
              .slice(0, 10)
              .map((record) => {
                const type = consentTypes.find((ct) => ct.key === record.consent_type);
                const date = record.granted ? record.granted_at : record.revoked_at;
                return (
                  <Box
                    key={record.id}
                    sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider', '&:last-child': { borderBottom: 0 } }}
                  >
                    <div>
                      <Box component="span" sx={{ fontWeight: 500 }}>
                        {record.student?.first_name} {record.student?.last_name}
                      </Box>
                      <Box component="span" sx={{ color: 'text.secondary' }}> - </Box>
                      <span>{type?.title}</span>
                    </div>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Badge variant={record.granted ? "default" : "destructive"}>
                        {record.granted ? "Granted" : "Revoked"}
                      </Badge>
                      <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {date && format(new Date(date), "MMM d, yyyy")}
                      </Box>
                    </Box>
                  </Box>
                );
              })}
          </Box>
        ) : (
          <Box sx={{ textAlign: 'center', py: 2, color: 'text.secondary' }}>No consent records yet</Box>
        )}
      </CardContent>
    </Card>
  );
}
