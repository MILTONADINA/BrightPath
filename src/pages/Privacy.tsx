import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import DescriptionIcon from "@mui/icons-material/Description";
import LockIcon from "@mui/icons-material/Lock";
import SecurityIcon from "@mui/icons-material/Security";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import Box from "@mui/material/Box";

export default function Privacy() {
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
            <Box component="h1" sx={{ fontSize: { sm: '2.25rem' }, fontWeight: 700 }}>Privacy Policy</Box>
            <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary' }}>
              Last updated: {new Date().toLocaleDateString()}
            </Box>
          </Box>

          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, fontSize: { sm: '1.25rem' } }}>
                <SecurityIcon sx={{ height: { sm: 20 }, width: { sm: 20 } }} />
                Our Commitment to Privacy
              </CardTitle>
            </CardHeader>
            <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
              <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary' }}>
                SchoolHub is committed to protecting the privacy and security of your personal information.
                This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our platform.
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <DescriptionIcon sx={{ height: 20, width: 20 }} />
                Information We Collect
              </CardTitle>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <div>
                <Box component="h3" sx={{ fontWeight: 600, mb: 1 }}>Personal Information</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>
                  We collect information that you provide directly to us, including:
                </Box>
                <Box component="ul" sx={{ listStyleType: 'disc', listStylePosition: 'inside', display: 'flex', flexDirection: 'column', gap: 0.5, fontSize: '0.875rem', color: 'text.secondary', ml: 2 }}>
                  <li>Name, email address, and contact information</li>
                  <li>Student and staff records (as required for school operations)</li>
                  <li>Academic records, grades, and attendance data</li>
                  <li>Financial information for payment processing</li>
                  <li>Communications and support requests</li>
                </Box>
              </div>

              <div>
                <Box component="h3" sx={{ fontWeight: 600, mb: 1 }}>Automatically Collected Information</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>
                  We automatically collect certain information about your device and usage:
                </Box>
                <Box component="ul" sx={{ listStyleType: 'disc', listStylePosition: 'inside', display: 'flex', flexDirection: 'column', gap: 0.5, fontSize: '0.875rem', color: 'text.secondary', ml: 2 }}>
                  <li>Device information and browser type</li>
                  <li>IP address and location data</li>
                  <li>Usage patterns and feature interactions</li>
                  <li>Performance metrics and error logs</li>
                </Box>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <VisibilityIcon sx={{ height: 20, width: 20 }} />
                How We Use Your Information
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, fontSize: '0.875rem', color: 'text.secondary' }}>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>Provide, maintain, and improve our services</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>Process transactions and send transaction notifications</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>Send administrative information and updates</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>Respond to your comments, questions, and requests</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>Monitor and analyze trends, usage, and activities</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>Detect, prevent, and address technical issues and security threats</span>
                </Box>
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <LockIcon sx={{ height: 20, width: 20 }} />
                Data Security
              </CardTitle>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                We implement industry-standard security measures to protect your information:
              </Box>
              <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>End-to-end encryption for sensitive data</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>Role-based access control (RBAC)</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>Multi-tenant data isolation</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>Regular security audits and penetration testing</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>Secure data centers with 24/7 monitoring</span>
                </Box>
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Your Rights</CardTitle>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Depending on your location, you may have the following rights:
              </Box>
              <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span><strong>Access:</strong> Request access to your personal data</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span><strong>Correction:</strong> Request correction of inaccurate data</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span><strong>Deletion:</strong> Request deletion of your personal data</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span><strong>Portability:</strong> Request transfer of your data</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span><strong>Objection:</strong> Object to processing of your data</span>
                </Box>
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Contact Us</CardTitle>
            </CardHeader>
            <CardContent>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2 }}>
                If you have any questions about this Privacy Policy, please contact us at:
              </Box>
              <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>privacy@schoolhub.example.com</Box>
            </CardContent>
          </Card>
        </Box>
      </Box>
    </Box>
  );
}
