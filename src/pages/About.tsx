import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { ArrowLeft, School, Users, Globe, Shield } from "lucide-react";

export default function About() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      <div className="container mx-auto px-6 sm:px-4 py-10 sm:py-8 max-w-4xl">
        <Button
          variant="ghost"
          className="mb-8 sm:mb-6 touch-manipulation"
          asChild
        >
          <Link to="/">
            <ArrowLeft className="mr-3 sm:mr-2 h-6 w-6 sm:h-4 sm:w-4" />
            <span className="text-base sm:text-sm">Back to Home</span>
          </Link>
        </Button>

        <div className="space-y-10 sm:space-y-8">
          <div className="text-center space-y-5 sm:space-y-4">
            <h1 className="text-5xl sm:text-4xl font-bold tracking-tight">About SchoolSync</h1>
            <p className="text-2xl sm:text-xl text-muted-foreground">
              Empowering educational institutions with modern management solutions
            </p>
          </div>

          <Card>
            <CardHeader className="pb-5 sm:pb-4">
              <CardTitle className="flex items-center gap-3 sm:gap-2 text-3xl sm:text-2xl">
                <School className="h-8 w-8 sm:h-5 sm:w-5" />
                Our Mission
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5 sm:space-y-4">
              <p className="text-lg sm:text-base text-muted-foreground leading-relaxed">
                SchoolSync is dedicated to transforming school administration through innovative technology. 
                We believe that educators should focus on teaching, not paperwork.
              </p>
              <p className="text-lg sm:text-base text-muted-foreground leading-relaxed">
                Our comprehensive platform streamlines everything from student enrollment to financial management, 
                making school operations more efficient and transparent.
              </p>
            </CardContent>
          </Card>

          <div className="grid md:grid-cols-3 gap-8 sm:gap-6">
            <Card>
              <CardHeader className="pb-4 sm:pb-3">
                <Users className="h-14 w-14 sm:h-8 sm:w-8 mb-4 sm:mb-2 text-primary" />
                <CardTitle className="text-2xl sm:text-xl">Multi-Tenant</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-lg sm:text-sm text-muted-foreground leading-relaxed">
                  Support for multiple schools and institutions with complete data isolation and customization.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-4 sm:pb-3">
                <Globe className="h-14 w-14 sm:h-8 sm:w-8 mb-4 sm:mb-2 text-primary" />
                <CardTitle className="text-2xl sm:text-xl">Global Ready</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-lg sm:text-sm text-muted-foreground leading-relaxed">
                  Built for international deployment with multi-currency, regional payment rails, and localization.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-4 sm:pb-3">
                <Shield className="h-14 w-14 sm:h-8 sm:w-8 mb-4 sm:mb-2 text-primary" />
                <CardTitle className="text-2xl sm:text-xl">Secure by Design</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-lg sm:text-sm text-muted-foreground leading-relaxed">
                  Enterprise-grade security with role-based access control, encryption, and compliance features.
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="pb-5 sm:pb-4">
              <CardTitle className="text-3xl sm:text-2xl">Our Values</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-5 sm:space-y-3 text-muted-foreground">
                <li className="flex items-start gap-4 sm:gap-2">
                  <span className="text-primary mt-1.5 sm:mt-1 text-2xl sm:text-base">•</span>
                  <span className="text-lg sm:text-base leading-relaxed"><strong>Transparency:</strong> Clear communication and open data practices</span>
                </li>
                <li className="flex items-start gap-4 sm:gap-2">
                  <span className="text-primary mt-1.5 sm:mt-1 text-2xl sm:text-base">•</span>
                  <span className="text-lg sm:text-base leading-relaxed"><strong>Innovation:</strong> Constantly improving and adapting to educational needs</span>
                </li>
                <li className="flex items-start gap-4 sm:gap-2">
                  <span className="text-primary mt-1.5 sm:mt-1 text-2xl sm:text-base">•</span>
                  <span className="text-lg sm:text-base leading-relaxed"><strong>Accessibility:</strong> Making school management tools available to all institutions</span>
                </li>
                <li className="flex items-start gap-4 sm:gap-2">
                  <span className="text-primary mt-1.5 sm:mt-1 text-2xl sm:text-base">•</span>
                  <span className="text-lg sm:text-base leading-relaxed"><strong>Privacy:</strong> Protecting student and staff data with the highest standards</span>
                </li>
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
