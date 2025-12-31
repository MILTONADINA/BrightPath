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

export default function Security() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      <div className="container mx-auto px-6 sm:px-4 py-10 sm:py-8 max-w-4xl">
        <Button
          variant="ghost"
          className="mb-10 sm:mb-6 touch-manipulation min-h-[56px] sm:min-h-[44px]"
          asChild
        >
          <Link to="/">
            <ArrowBackIcon className="mr-3 sm:mr-2 h-6 w-6 sm:h-4 sm:w-4" />
            <span className="text-lg sm:text-base">Back to Home</span>
          </Link>
        </Button>

        <div className="space-y-10 sm:space-y-8">
          <div className="text-center space-y-5 sm:space-y-4">
            <h1 className="text-6xl sm:text-4xl font-bold tracking-tight">Security Overview</h1>
            <p className="text-2xl sm:text-xl text-muted-foreground">
              How we protect your data and ensure platform security
            </p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <SecurityIcon className="h-5 w-5" />
                Our Security Commitment
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-muted-foreground">
                At SchoolHub, security is not an afterthought—it's built into every layer of our platform.
                We employ industry-leading security practices to protect your sensitive educational data.
              </p>
            </CardContent>
          </Card>

          <div className="grid md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <LockIcon className="h-8 w-8 mb-2 text-primary" />
                <CardTitle>Data Encryption</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  All data is encrypted both in transit (TLS 1.3) and at rest (AES-256).
                  Sensitive fields receive additional encryption layers.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <VpnKeyIcon className="h-8 w-8 mb-2 text-primary" />
                <CardTitle>Access Control</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  Role-Based Access Control (RBAC) ensures users only access data they're authorized to see.
                  Multi-factor authentication available for all accounts.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <StorageIcon className="h-8 w-8 mb-2 text-primary" />
                <CardTitle>Multi-Tenant Isolation</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  Complete data isolation between institutions using Row-Level Security (RLS).
                  Your school's data is never accessible to other tenants.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <VisibilityIcon className="h-8 w-8 mb-2 text-primary" />
                <CardTitle>Audit Logging</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  Comprehensive audit trails track all data access and modifications.
                  Sensitive operations require explicit approval and are logged.
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Security Features</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <h3 className="font-semibold mb-3">Infrastructure Security</h3>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    <li className="flex items-start gap-2">
                      <span className="text-primary mt-1">✓</span>
                      <span>Regular security audits and penetration testing</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-primary mt-1">✓</span>
                      <span>DDoS protection and rate limiting</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-primary mt-1">✓</span>
                      <span>Secure data centers with 24/7 monitoring</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-primary mt-1">✓</span>
                      <span>Automated security updates and patches</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-primary mt-1">✓</span>
                      <span>Intrusion detection and prevention systems</span>
                    </li>
                  </ul>
                </div>

                <div>
                  <h3 className="font-semibold mb-3">Application Security</h3>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    <li className="flex items-start gap-2">
                      <span className="text-primary mt-1">✓</span>
                      <span>Content Security Policy (CSP) enforcement</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-primary mt-1">✓</span>
                      <span>SQL injection and XSS protection</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-primary mt-1">✓</span>
                      <span>CSRF token validation</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-primary mt-1">✓</span>
                      <span>Input validation and sanitization</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-primary mt-1">✓</span>
                      <span>Secure session management</span>
                    </li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Compliance & Standards</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                SchoolHub adheres to international security standards and educational data protection regulations:
              </p>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>GDPR Compliant:</strong> Full compliance with European data protection regulations</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>FERPA Ready:</strong> Designed to support U.S. educational privacy requirements</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>ISO 27001:</strong> Information security management practices</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>SOC 2 Type II:</strong> Third-party security and availability audits</span>
                </li>
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Data Backup & Recovery</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>Automated daily backups with point-in-time recovery</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>Geographically distributed backup storage</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>Regular disaster recovery testing</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>99.9% uptime SLA with redundant infrastructure</span>
                </li>
              </ul>
            </CardContent>
          </Card>

          <Card className="border-destructive/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-destructive">
                <WarningIcon className="h-5 w-5" />
                Report a Security Issue
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                If you discover a security vulnerability, please report it responsibly. We appreciate the security community's efforts
                to help keep SchoolHub secure.
              </p>
              <div className="bg-muted/50 p-4 rounded-lg">
                <p className="text-sm font-medium mb-2">Contact our security team:</p>
                <p className="text-sm">security@schoolhub.example.com</p>
                <p className="text-xs text-muted-foreground mt-2">
                  Please include detailed steps to reproduce the issue. We aim to respond within 24 hours.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
