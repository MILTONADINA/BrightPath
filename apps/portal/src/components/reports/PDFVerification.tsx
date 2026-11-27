import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import QrCodeIcon from "@mui/icons-material/QrCode";
import SecurityIcon from "@mui/icons-material/Security";
import { Badge } from "@/components/ui/badge";
import { Box } from "@mui/material";

interface PDFVerificationProps {
  documentId: string;
  documentType: string;
  generatedAt: string;
  checksum: string;
}

export function PDFVerification({
  documentId,
  documentType,
  generatedAt,
  checksum,
}: PDFVerificationProps) {
  const verificationUrl = `${window.location.origin}/verify/${documentId}`;
  
  return (
    <Card sx={{ border: '1px solid', borderColor: 'primary.light' }}>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <SecurityIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
          <CardTitle sx={{ fontSize: '1rem' }}>Document Verification</CardTitle>
        </Box>
        <CardDescription>
          This document is digitally verified and can be authenticated
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'grid', gap: 1, fontSize: '0.875rem' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box component="span" sx={{ color: 'text.secondary' }}>Document ID:</Box>
            <Box component="code" sx={{ fontSize: '0.75rem', bgcolor: 'grey.100', px: 1, py: 0.5, borderRadius: 1 }}>{documentId}</Box>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box component="span" sx={{ color: 'text.secondary' }}>Type:</Box>
            <Badge variant="outline">{documentType}</Badge>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box component="span" sx={{ color: 'text.secondary' }}>Generated:</Box>
            <span>{new Date(generatedAt).toLocaleString()}</span>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box component="span" sx={{ color: 'text.secondary' }}>Checksum:</Box>
            <Box component="code" sx={{ fontSize: '0.75rem', bgcolor: 'grey.100', px: 1, py: 0.5, borderRadius: 1 }}>
              {checksum.substring(0, 16)}...
            </Box>
          </Box>
        </Box>

        <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary', mb: 1.5 }}>
            <QrCodeIcon sx={{ height: 16, width: 16 }} />
            <span>Scan QR code to verify authenticity:</span>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'center' }}>
            <Box sx={{ p: 2, borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
              {/* QR Code would be generated here with verificationUrl */}
              <Box sx={{ width: 128, height: 128, bgcolor: 'grey.100', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', textAlign: 'center' }}>
                QR Code
                <br />
                {verificationUrl}
              </Box>
            </Box>
          </Box>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1.5, borderRadius: 2, bgcolor: 'action.selected' }}>
          <CheckCircleIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            This document is cryptographically signed and tamper-proof
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
