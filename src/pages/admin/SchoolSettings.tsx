/**
 * School Settings
 * Configure school profile, terms, channels, privacy
 */

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { PageHeader } from "@/components/shared/PageHeader";
import { School, Calendar, MessageSquare, Shield, Globe } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function SchoolSettings() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="School Settings"
        description="Configure your school profile and preferences"
      />

      <Tabs defaultValue="profile" className="space-y-6">
        <TabsList>
          <TabsTrigger value="profile">
            <School className="h-4 w-4 mr-2" />
            Profile
          </TabsTrigger>
          <TabsTrigger value="terms">
            <Calendar className="h-4 w-4 mr-2" />
            Academic Terms
          </TabsTrigger>
          <TabsTrigger value="channels">
            <MessageSquare className="h-4 w-4 mr-2" />
            Communication
          </TabsTrigger>
          <TabsTrigger value="privacy">
            <Shield className="h-4 w-4 mr-2" />
            Privacy & Consent
          </TabsTrigger>
          <TabsTrigger value="localization">
            <Globe className="h-4 w-4 mr-2" />
            Localization
          </TabsTrigger>
        </TabsList>

        {/* School Profile */}
        <TabsContent value="profile" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>School Information</CardTitle>
              <CardDescription>Basic details about your institution</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="school-name">School Name</Label>
                  <Input id="school-name" placeholder="Enter school name" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="school-code">School Code</Label>
                  <Input id="school-code" placeholder="e.g., SCH001" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="address">Physical Address</Label>
                  <Input id="address" placeholder="Street address" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Main Phone</Label>
                  <Input id="phone" type="tel" placeholder="+254..." />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Official Email</Label>
                  <Input id="email" type="email" placeholder="info@school.com" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="website">Website</Label>
                  <Input id="website" type="url" placeholder="https://..." />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="motto">School Motto</Label>
                <Textarea id="motto" placeholder="Enter school motto or mission" />
              </div>
              <Button>Save Changes</Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Academic Terms */}
        <TabsContent value="terms" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Academic Year & Terms</CardTitle>
              <CardDescription>Define your academic calendar structure</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="current-year">Current Academic Year</Label>
                  <Input id="current-year" placeholder="2025" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="term-structure">Term Structure</Label>
                  <Input id="term-structure" value="3 terms per year" disabled />
                </div>
              </div>
              <div className="border rounded-lg p-4">
                <h4 className="font-medium mb-2">Term 1</h4>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="term1-start">Start Date</Label>
                    <Input id="term1-start" type="date" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="term1-end">End Date</Label>
                    <Input id="term1-end" type="date" />
                  </div>
                </div>
              </div>
              <Button>Update Academic Calendar</Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Communication Channels */}
        <TabsContent value="channels" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Communication Channels</CardTitle>
              <CardDescription>Configure SMS, WhatsApp, and email settings</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>SMS Notifications</Label>
                  <p className="text-sm text-muted-foreground">Send notifications via SMS</p>
                </div>
                <Switch />
              </div>
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>WhatsApp Messaging</Label>
                  <p className="text-sm text-muted-foreground">Enable WhatsApp for communication</p>
                </div>
                <Switch />
              </div>
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Email Notifications</Label>
                  <p className="text-sm text-muted-foreground">Send notifications via email</p>
                </div>
                <Switch defaultChecked />
              </div>
              <Button>Save Settings</Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Privacy & Consent */}
        <TabsContent value="privacy" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Privacy & Consent Settings</CardTitle>
              <CardDescription>Manage data protection and consent requirements</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Require Consent for Communications</Label>
                  <p className="text-sm text-muted-foreground">Users must opt-in to receive messages</p>
                </div>
                <Switch defaultChecked />
              </div>
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Allow Data Export</Label>
                  <p className="text-sm text-muted-foreground">Users can export their data</p>
                </div>
                <Switch defaultChecked />
              </div>
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Audit Logging</Label>
                  <p className="text-sm text-muted-foreground">Track all data access and changes</p>
                </div>
                <Switch defaultChecked />
              </div>
              <Button>Update Privacy Settings</Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Localization */}
        <TabsContent value="localization" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Localization Settings</CardTitle>
              <CardDescription>Configure language, currency, and regional preferences</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="language">Default Language</Label>
                  <Input id="language" value="English" disabled />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="currency">Currency</Label>
                  <Input id="currency" value="KES" disabled />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="timezone">Timezone</Label>
                  <Input id="timezone" value="Africa/Nairobi" disabled />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="date-format">Date Format</Label>
                  <Input id="date-format" value="DD/MM/YYYY" disabled />
                </div>
              </div>
              <Button>Save Preferences</Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
