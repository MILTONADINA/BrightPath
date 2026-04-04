import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Box } from "@mui/material";

export function DeploymentOptionsCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Deployment Options</CardTitle>
        <CardDescription>
          This application can be deployed to various platforms
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <div>
            <Box component="h4" sx={{ fontWeight: 500, mb: 0.5 }}>
              Current Platform (Recommended)
            </Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Deployed with Supabase backend - Fully configured and ready
            </Box>
          </div>

          <div>
            <Box component="h4" sx={{ fontWeight: 500, mb: 0.5 }}>
              Alternative Deployment Options
            </Box>
            <Box component="ul" sx={{ fontSize: '0.875rem', color: 'text.secondary', display: 'flex', flexDirection: 'column', gap: 0.5, listStyleType: 'disc', listStylePosition: 'inside' }}>
              <li>Vercel - Connect GitHub repo and deploy</li>
              <li>Netlify - Connect GitHub repo and deploy</li>
              <li>AWS Amplify - Connect GitHub repo and deploy</li>
              <li>
                Self-hosted - Clone repo, build, and host on your own
                infrastructure
              </li>
            </Box>
          </div>

          <Alert>
            <AlertDescription sx={{ fontSize: '0.75rem' }}>
              <strong>Note:</strong> This app uses Supabase for backend
              services. To deploy elsewhere, you'll need to either:
              <br />• Keep using the same Supabase project (recommended)
              <br />• Migrate to your own Supabase instance
              <br />• Refactor to use a different backend (requires
              significant code changes)
            </AlertDescription>
          </Alert>
        </Box>
      </CardContent>
    </Card>
  );
}
