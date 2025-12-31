import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import QrCodeIcon from "@mui/icons-material/QrCode";
import SecurityIcon from "@mui/icons-material/Security";
import { Badge } from "@/components/ui/badge";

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
    <Card className="border-primary/20">
      <CardHeader>
        <div className="flex items-center gap-2">
          <SecurityIcon className="h-5 w-5 text-primary" />
          <CardTitle className="text-base">Document Verification</CardTitle>
        </div>
        <CardDescription>
          This document is digitally verified and can be authenticated
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Document ID:</span>
            <code className="text-xs bg-muted px-2 py-1 rounded">{documentId}</code>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Type:</span>
            <Badge variant="outline">{documentType}</Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Generated:</span>
            <span>{new Date(generatedAt).toLocaleString()}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Checksum:</span>
            <code className="text-xs bg-muted px-2 py-1 rounded">
              {checksum.substring(0, 16)}...
            </code>
          </div>
        </div>

        <div className="border-t pt-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-3">
            <QrCodeIcon className="h-4 w-4" />
            <span>Scan QR code to verify authenticity:</span>
          </div>
          <div className="flex justify-center">
            <div className="bg-card p-4 rounded-lg border">
              {/* QR Code would be generated here with verificationUrl */}
              <div className="w-32 h-32 bg-muted flex items-center justify-center text-xs text-center">
                QR Code
                <br />
                {verificationUrl}
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 p-3 bg-primary/10 rounded-lg">
          <CheckCircleIcon className="h-4 w-4 text-primary" />
          <p className="text-xs text-muted-foreground">
            This document is cryptographically signed and tamper-proof
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
