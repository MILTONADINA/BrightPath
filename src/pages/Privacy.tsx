import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { 
  ArrowLeft, 
  Shield, 
  Lock, 
  Eye, 
  FileText, 
  Globe, 
  Clock, 
  UserCheck,
  Database,
  Bell,
  Trash2,
  Download,
  Baby
} from "lucide-react";
import { Separator } from "@/components/ui/separator";

export default function Privacy() {
  return (
    <div className="min-h-screen bg-linear-to-b from-background to-muted/20">
      <div className="container mx-auto px-6 sm:px-4 py-10 sm:py-8 max-w-4xl">
        <Button
          variant="ghost"
          className="mb-10 sm:mb-6 touch-manipulation min-h-[56px] sm:min-h-[44px]"
          asChild
        >
          <Link to="/">
            <ArrowLeft className="mr-3 sm:mr-2 h-6 w-6 sm:h-4 sm:w-4" />
            <span className="text-lg sm:text-base">Back to Home</span>
          </Link>
        </Button>

        <div className="space-y-10 sm:space-y-8">
          <div className="text-center space-y-5 sm:space-y-4">
            <h1 className="text-6xl sm:text-4xl font-bold tracking-tight">Privacy Policy</h1>
            <p className="text-xl sm:text-base text-muted-foreground">
              Last updated: December 29, 2024
            </p>
            <p className="text-sm text-muted-foreground">
              Effective Date: January 1, 2025
            </p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-3 sm:gap-2 text-3xl sm:text-xl">
                <Shield className="h-8 w-8 sm:h-5 sm:w-5" />
                Our Commitment to Privacy
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5 sm:space-y-4">
              <p className="text-lg sm:text-base text-muted-foreground">
                BrightPath/SchoolHub Africa ("we," "our," or "us") is committed to protecting the privacy and security of your personal information.
                This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our school management platform.
              </p>
              <p className="text-sm text-muted-foreground">
                By using our services, you consent to the data practices described in this policy. If you do not agree with this policy, please do not use our services.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Information We Collect
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h3 className="font-semibold mb-2">Personal Information</h3>
                <p className="text-sm text-muted-foreground mb-2">
                  We collect information that you provide directly to us, including:
                </p>
                <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                  <li>Name, email address, and contact information</li>
                  <li>Student and staff records (as required for school operations)</li>
                  <li>Academic records, grades, and attendance data</li>
                  <li>Financial information for payment processing</li>
                  <li>Communications and support requests</li>
                  <li>Profile photos and identification documents</li>
                </ul>
              </div>

              <div>
                <h3 className="font-semibold mb-2">Automatically Collected Information</h3>
                <p className="text-sm text-muted-foreground mb-2">
                  We automatically collect certain information about your device and usage:
                </p>
                <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                  <li>Device information and browser type</li>
                  <li>IP address and approximate location (country/region)</li>
                  <li>Usage patterns and feature interactions</li>
                  <li>Performance metrics and error logs</li>
                  <li>Cookies and similar tracking technologies</li>
                </ul>
              </div>
            </CardContent>
          </Card>

          {/* Children's Privacy - Critical for school systems */}
          <Card className="border-primary/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-primary">
                <Baby className="h-5 w-5" />
                Children's Privacy & Student Data
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                <strong>Special Protections for Minors:</strong> As a school management system, we handle data of students who may be under 18 years of age. We implement additional safeguards for this data:
              </p>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>Parental Consent:</strong> For students under 13, we require verifiable parental consent before collecting personal information.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>Educational Purpose Only:</strong> Student data is used solely for legitimate educational purposes and school administration.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>Limited Sharing:</strong> We do not sell student data to third parties or use it for advertising.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>Parent/Guardian Access:</strong> Parents and guardians can review, request correction, or deletion of their child's information.</span>
                </li>
              </ul>
              <p className="text-sm text-muted-foreground mt-4">
                Schools using our platform are considered "Data Controllers" for student data, and we act as a "Data Processor" on their behalf.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Eye className="h-5 w-5" />
                How We Use Your Information
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>Provide, maintain, and improve our services</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>Process transactions and send transaction notifications</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>Send administrative information and updates</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>Respond to your comments, questions, and requests</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>Monitor and analyze trends, usage, and activities</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>Detect, prevent, and address technical issues and security threats</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>Comply with legal obligations and enforce our terms</span>
                </li>
              </ul>
            </CardContent>
          </Card>

          {/* Legal Basis for Processing - GDPR */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Globe className="h-5 w-5" />
                Legal Basis for Processing (GDPR)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                For users in the European Economic Area (EEA), UK, and similar jurisdictions, we process personal data based on:
              </p>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>Contract Performance:</strong> To provide and maintain our services per our Terms of Service.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>Legitimate Interests:</strong> For analytics, security, fraud prevention, and service improvement.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>Consent:</strong> For marketing communications and optional features (you may withdraw consent at any time).</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>Legal Obligation:</strong> To comply with applicable laws and regulations.</span>
                </li>
              </ul>
            </CardContent>
          </Card>

          {/* Data Retention */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Data Retention
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                We retain personal data only as long as necessary for the purposes described in this policy:
              </p>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>Active Accounts:</strong> Data retained while account is active plus 3 years after account closure.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>Academic Records:</strong> Retained for 7 years or as required by educational regulations in your jurisdiction.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>Financial Records:</strong> Retained for 7 years for tax and audit compliance.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>Audit Logs:</strong> Security and access logs retained for 2 years.</span>
                </li>
              </ul>
              <p className="text-sm text-muted-foreground mt-4">
                After retention periods expire, data is securely deleted or anonymized.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Lock className="h-5 w-5" />
                Data Security
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                We implement industry-standard security measures to protect your information:
              </p>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>AES-256 encryption for data at rest and TLS 1.3 for data in transit</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>Role-based access control (RBAC) with least-privilege principles</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>Multi-tenant data isolation using Row-Level Security (RLS)</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>Two-factor authentication (2FA) support</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>Regular security audits and vulnerability assessments</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>Secure data centers with SOC 2 certification (hosted on Supabase/AWS)</span>
                </li>
              </ul>
            </CardContent>
          </Card>

          {/* Data Sharing */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserCheck className="h-5 w-5" />
                Data Sharing & Third Parties
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                We may share your information with:
              </p>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>Service Providers:</strong> Third-party vendors who assist with payment processing (Stripe, M-Pesa), hosting (Supabase), and analytics (Sentry).</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>Your Institution:</strong> School administrators who manage your account.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>Legal Requirements:</strong> When required by law, court order, or government request.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>Business Transfers:</strong> In connection with a merger, acquisition, or sale of assets.</span>
                </li>
              </ul>
              <p className="text-sm text-muted-foreground font-medium mt-4">
                We do NOT sell your personal information to third parties.
              </p>
            </CardContent>
          </Card>

          {/* International Transfers */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Database className="h-5 w-5" />
                International Data Transfers
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Your data may be processed in countries outside your residence. We ensure adequate protection through:
              </p>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>Standard Contractual Clauses (SCCs) approved by the European Commission</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>Data processing agreements with all third-party providers</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>Encryption of data during all transfers</span>
                </li>
              </ul>
            </CardContent>
          </Card>

          {/* Your Rights */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Download className="h-5 w-5" />
                Your Rights
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Depending on your location, you may have the following rights:
              </p>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>Access:</strong> Request a copy of your personal data in a portable format</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>Correction:</strong> Request correction of inaccurate or incomplete data</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>Deletion:</strong> Request deletion of your personal data ("Right to be Forgotten")</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>Restriction:</strong> Request restriction of processing in certain circumstances</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>Portability:</strong> Request transfer of your data to another provider</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>Objection:</strong> Object to processing based on legitimate interests</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>Withdraw Consent:</strong> Withdraw consent where processing is based on consent</span>
                </li>
              </ul>
              <p className="text-sm text-muted-foreground mt-4">
                To exercise these rights, contact us at the email below. We will respond within 30 days.
              </p>
            </CardContent>
          </Card>

          {/* Cookies */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-5 w-5" />
                Cookies & Tracking
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                We use cookies and similar technologies for:
              </p>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>Essential Cookies:</strong> Required for authentication and security (cannot be disabled)</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>Functional Cookies:</strong> Remember your preferences and settings</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span><strong>Analytics Cookies:</strong> Help us understand how you use our service (can be disabled)</span>
                </li>
              </ul>
              <p className="text-sm text-muted-foreground mt-4">
                You can manage cookie preferences in your browser settings or through our cookie consent banner.
              </p>
            </CardContent>
          </Card>

          {/* Updates */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Trash2 className="h-5 w-5" />
                Policy Updates
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                We may update this Privacy Policy periodically. We will notify you of material changes by:
              </p>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>Posting the updated policy on this page with a new "Last Updated" date</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>Sending an email notification for significant changes</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>Displaying a notice within the application</span>
                </li>
              </ul>
            </CardContent>
          </Card>

          <Separator />

          <Card>
            <CardHeader>
              <CardTitle>Contact Us</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                If you have any questions about this Privacy Policy or wish to exercise your rights, please contact us:
              </p>
              <div className="space-y-2">
                <p className="text-sm"><strong>Privacy Officer:</strong> privacy@brightpath.app</p>
                <p className="text-sm"><strong>General Support:</strong> support@brightpath.app</p>
                <p className="text-sm"><strong>Data Protection Requests:</strong> dpo@brightpath.app</p>
              </div>
              <p className="text-sm text-muted-foreground mt-4">
                If you are in the EEA or UK and believe we have not adequately addressed your concerns, you have the right to lodge a complaint with your local Data Protection Authority.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
