import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import Box from "@mui/material/Box";

export default function Terms() {
  return (
    <Box sx={{ minHeight: '100vh' }}>
      <Box sx={{ px: { sm: 2 }, py: { sm: 4 } ,  maxWidth: '56rem', mx: 'auto', px: 3, py: 5 }}>
        <Button
          variant="ghost"
          sx={{ mb: { sm: 3 }, minHeight: { sm: '44px' } }}
          asChild
        >
          <Link to="/">
            <ArrowBackIcon sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 } }} />
            <Box component="span" sx={{ fontSize: { sm: '1rem' } }}>Back to Home</Box>
          </Link>
        </Button>

        <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 4 } ,  display: 'flex', flexDirection: 'column', gap: 5 }}>
          <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } ,  textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            <Box component="h1" sx={{ fontSize: { sm: '2.25rem' }, fontWeight: 700 }}>Terms of Service</Box>
            <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary' }}>
              Last updated: {new Date().toLocaleDateString()}
            </Box>
          </Box>

          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <DescriptionIcon sx={{ height: 20, width: 20 }} />
                Agreement to Terms
              </CardTitle>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="p" sx={{ color: 'text.secondary' }}>
                By accessing and using SchoolHub, you agree to be bound by these Terms of Service and all applicable laws and regulations.
                If you do not agree with any of these terms, you are prohibited from using or accessing this platform.
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CheckCircleIcon sx={{ height: 20, width: 20 }} />
                Use License
              </CardTitle>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>
                Permission is granted to use SchoolHub for school management purposes subject to the following conditions:
              </Box>
              <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>The service is provided for legitimate educational institution management</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>You must maintain the security and confidentiality of your account credentials</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>You are responsible for all activities under your account</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>You must comply with all applicable data protection regulations</span>
                </Box>
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CancelIcon sx={{ height: 20, width: 20 }} />
                Prohibited Uses
              </CardTitle>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>
                You may not use SchoolHub for:
              </Box>
              <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'error.main', mt: 0.5 }}>•</Box>
                  <span>Any unlawful purpose or in violation of any local, state, or international law</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'error.main', mt: 0.5 }}>•</Box>
                  <span>Unauthorized access to other users' data or systems</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'error.main', mt: 0.5 }}>•</Box>
                  <span>Distributing malware, viruses, or any harmful code</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'error.main', mt: 0.5 }}>•</Box>
                  <span>Harassment, abuse, or harm to others</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'error.main', mt: 0.5 }}>•</Box>
                  <span>Reverse engineering or attempting to extract source code</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'error.main', mt: 0.5 }}>•</Box>
                  <span>Automated data scraping or excessive API usage</span>
                </Box>
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Service Availability</CardTitle>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                We strive to provide reliable service but do not guarantee uninterrupted access. We reserve the right to:
              </Box>
              <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>Modify or discontinue services with reasonable notice</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>Perform scheduled maintenance with advance notification</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>Suspend accounts that violate these terms</span>
                </Box>
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Data and Privacy</CardTitle>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>
                Your use of SchoolHub is also governed by our Privacy Policy. Key points include:
              </Box>
              <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>You retain ownership of all data you input into the system</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>We implement multi-tenant isolation to protect your data</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>Data is encrypted both in transit and at rest</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>You can export your data at any time</span>
                </Box>
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Subscription and Payments</CardTitle>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>Subscription fees are billed according to your selected plan</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>Prices are subject to change with 30 days notice</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>Refunds are handled according to our refund policy</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>Non-payment may result in service suspension</span>
                </Box>
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <ErrorIcon sx={{ height: 20, width: 20 }} />
                Limitation of Liability
              </CardTitle>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                SchoolHub and its suppliers shall not be liable for any indirect, incidental, special, consequential, or punitive damages
                resulting from your use or inability to use the service. This includes data loss, business interruption, or lost profits.
              </Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Some jurisdictions do not allow limitations on implied warranties or liability for certain damages,
                so these limitations may not apply to you.
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Changes to Terms</CardTitle>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                We reserve the right to modify these terms at any time. Changes will be effective immediately upon posting to the platform.
                Your continued use of SchoolHub after changes constitutes acceptance of the modified terms.
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Contact Information</CardTitle>
            </CardHeader>
            <CardContent>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2 }}>
                Questions about the Terms of Service should be sent to:
              </Box>
              <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>legal@schoolhub.example.com</Box>
            </CardContent>
          </Card>
        </Box>
      </Box>
    </Box>
  );
}
