import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import LockIcon from "@mui/icons-material/Lock";
import SecurityIcon from "@mui/icons-material/Security";
import StorageIcon from "@mui/icons-material/Storage";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VpnKeyIcon from "@mui/icons-material/VpnKey";
import WarningIcon from "@mui/icons-material/Warning";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import Box from "@mui/material/Box";

export default function Security() {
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
            <Box component="h1" sx={{ fontSize: { sm: '2.25rem' }, fontWeight: 700 }}>Security Overview</Box>
            <Box component="p" sx={{ fontSize: { sm: '1.25rem' }, color: 'text.secondary' }}>
              How we protect your data and ensure platform security
            </Box>
          </Box>

          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <SecurityIcon sx={{ height: 20, width: 20 }} />
                Our Security Commitment
              </CardTitle>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="p" sx={{ color: 'text.secondary' }}>
                At SchoolHub, security is not an afterthought—it's built into every layer of our platform.
                We employ industry-leading security practices to protect your sensitive educational data.
              </Box>
            </CardContent>
          </Card>

          <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 3 }}>
            <Card>
              <CardHeader>
                <LockIcon sx={{ height: 32, width: 32, mb: 1, color: 'primary.main' }} />
                <CardTitle>Data Encryption</CardTitle>
              </CardHeader>
              <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  All data is encrypted both in transit (TLS 1.3) and at rest (AES-256).
                  Sensitive fields receive additional encryption layers.
                </Box>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <VpnKeyIcon sx={{ height: 32, width: 32, mb: 1, color: 'primary.main' }} />
                <CardTitle>Access Control</CardTitle>
              </CardHeader>
              <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Role-Based Access Control (RBAC) ensures users only access data they're authorized to see.
                  Multi-factor authentication available for all accounts.
                </Box>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <StorageIcon sx={{ height: 32, width: 32, mb: 1, color: 'primary.main' }} />
                <CardTitle>Multi-Tenant Isolation</CardTitle>
              </CardHeader>
              <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Complete data isolation between institutions using Row-Level Security (RLS).
                  Your school's data is never accessible to other tenants.
                </Box>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <VisibilityIcon sx={{ height: 32, width: 32, mb: 1, color: 'primary.main' }} />
                <CardTitle>Audit Logging</CardTitle>
              </CardHeader>
              <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Comprehensive audit trails track all data access and modifications.
                  Sensitive operations require explicit approval and are logged.
                </Box>
              </CardContent>
            </Card>
          </Box>

          <Card>
            <CardHeader>
              <CardTitle>Security Features</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <div>
                  <Box component="h3" sx={{ fontWeight: 600, mb: 1.5 }}>Infrastructure Security</Box>
                  <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                    <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                      <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>✓</Box>
                      <span>Regular security audits and penetration testing</span>
                    </Box>
                    <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                      <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>✓</Box>
                      <span>DDoS protection and rate limiting</span>
                    </Box>
                    <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                      <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>✓</Box>
                      <span>Secure data centers with 24/7 monitoring</span>
                    </Box>
                    <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                      <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>✓</Box>
                      <span>Automated security updates and patches</span>
                    </Box>
                    <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                      <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>✓</Box>
                      <span>Intrusion detection and prevention systems</span>
                    </Box>
                  </Box>
                </div>

                <div>
                  <Box component="h3" sx={{ fontWeight: 600, mb: 1.5 }}>Application Security</Box>
                  <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                    <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                      <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>✓</Box>
                      <span>Content Security Policy (CSP) enforcement</span>
                    </Box>
                    <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                      <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>✓</Box>
                      <span>SQL injection and XSS protection</span>
                    </Box>
                    <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                      <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>✓</Box>
                      <span>CSRF token validation</span>
                    </Box>
                    <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                      <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>✓</Box>
                      <span>Input validation and sanitization</span>
                    </Box>
                    <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                      <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>✓</Box>
                      <span>Secure session management</span>
                    </Box>
                  </Box>
                </div>
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Compliance & Standards</CardTitle>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                SchoolHub adheres to international security standards and educational data protection regulations:
              </Box>
              <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span><strong>GDPR Compliant:</strong> Full compliance with European data protection regulations</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span><strong>FERPA Ready:</strong> Designed to support U.S. educational privacy requirements</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span><strong>ISO 27001:</strong> Information security management practices</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span><strong>SOC 2 Type II:</strong> Third-party security and availability audits</span>
                </Box>
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Data Backup & Recovery</CardTitle>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>Automated daily backups with point-in-time recovery</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>Geographically distributed backup storage</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>Regular disaster recovery testing</span>
                </Box>
                <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <Box component="span" sx={{ color: 'primary.main', mt: 0.5 }}>•</Box>
                  <span>99.9% uptime SLA with redundant infrastructure</span>
                </Box>
              </Box>
            </CardContent>
          </Card>

          <Card className="border-destructive/50">
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'error.main' }}>
                <WarningIcon sx={{ height: 20, width: 20 }} />
                Report a Security Issue
              </CardTitle>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                If you discover a security vulnerability, please report it responsibly. We appreciate the security community's efforts
                to help keep SchoolHub secure.
              </Box>
              <Box sx={{ p: 2, borderRadius: '8px', bgcolor: 'action.hover' }}>
                <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, mb: 1 }}>Contact our security team:</Box>
                <Box component="p" sx={{ fontSize: '0.875rem' }}>security@schoolhub.example.com</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1 }}>
                  Please include detailed steps to reproduce the issue. We aim to respond within 24 hours.
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Box>
      </Box>
    </Box>
  );
}
