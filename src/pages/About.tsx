import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { ArrowLeft, School, Users, Globe, Shield } from "lucide-react";

export default function About() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      <div className="container mx-auto px-8 sm:px-6 md:px-4 py-12 sm:py-10 md:py-8 max-w-4xl">
        <Button
          variant="ghost"
          className="mb-10 sm:mb-8 md:mb-6 touch-manipulation min-h-[56px] sm:min-h-[48px] md:min-h-[40px]"
          asChild
        >
          <Link to="/">
            <ArrowLeft className="mr-4 sm:mr-3 md:mr-2 h-8 w-8 sm:h-6 sm:w-6 md:h-4 md:w-4" />
            <span className="text-lg sm:text-base md:text-sm">Back to Home</span>
          </Link>
        </Button>

        <div className="space-y-12 sm:space-y-10 md:space-y-8">
          <div className="text-center space-y-6 sm:space-y-5 md:space-y-4">
            <h1 className="text-6xl sm:text-5xl md:text-4xl font-bold tracking-tight">About SchoolSync</h1>
            <p className="text-3xl sm:text-2xl md:text-xl text-muted-foreground">
              Empowering educational institutions with modern management solutions
            </p>
          </div>

          <Card>
            <CardHeader className="pb-6 sm:pb-5 md:pb-4">
              <CardTitle className="flex items-center gap-4 sm:gap-3 md:gap-2 text-4xl sm:text-3xl md:text-2xl">
                <School className="h-10 w-10 sm:h-8 sm:w-8 md:h-5 md:w-5" />
                Our Mission
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6 sm:space-y-5 md:space-y-4">
              <p className="text-xl sm:text-lg md:text-base text-muted-foreground leading-relaxed">
                SchoolSync is dedicated to transforming school administration through innovative technology. 
                We believe that educators should focus on teaching, not paperwork.
              </p>
              <p className="text-lg sm:text-base text-muted-foreground leading-relaxed">
                Our comprehensive platform streamlines everything from student enrollment to financial management, 
                making school operations more efficient and transparent.
              </p>
            </CardContent>
          </Card>

          <div className="grid md:grid-cols-3 gap-10 sm:gap-8 md:gap-6">
            <Card>
              <CardHeader className="pb-5 sm:pb-4 md:pb-3">
                <Users className="h-16 w-16 sm:h-12 sm:w-12 md:h-8 md:w-8 mb-5 sm:mb-3 md:mb-2 text-primary" />
                <CardTitle className="text-3xl sm:text-2xl md:text-xl">Multi-Tenant</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xl sm:text-lg md:text-sm text-muted-foreground leading-relaxed">
                  Support for multiple schools and institutions with complete data isolation and customization.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-5 sm:pb-3">
                <Globe className="h-16 w-16 sm:h-8 sm:w-8 mb-5 sm:mb-2 text-primary" />
                <CardTitle className="text-3xl sm:text-xl">Global Ready</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xl sm:text-sm text-muted-foreground leading-relaxed">
                  Built for international deployment with multi-currency, regional payment rails, and localization.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-5 sm:pb-3">
                <Shield className="h-16 w-16 sm:h-8 sm:w-8 mb-5 sm:mb-2 text-primary" />
                <CardTitle className="text-3xl sm:text-xl">Secure by Design</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xl sm:text-sm text-muted-foreground leading-relaxed">
                  Enterprise-grade security with role-based access control, encryption, and compliance features.
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="pb-6 sm:pb-4">
              <CardTitle className="text-4xl sm:text-2xl">Our Values</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-6 sm:space-y-3 text-muted-foreground">
                <li className="flex items-start gap-5 sm:gap-2">
                  <span className="text-primary mt-2 sm:mt-1 text-3xl sm:text-base">•</span>
                  <span className="text-xl sm:text-base leading-relaxed"><strong>Transparency:</strong> Clear communication and open data practices</span>
                </li>
                <li className="flex items-start gap-5 sm:gap-2">
                  <span className="text-primary mt-2 sm:mt-1 text-3xl sm:text-base">•</span>
                  <span className="text-xl sm:text-base leading-relaxed"><strong>Innovation:</strong> Constantly improving and adapting to educational needs</span>
                </li>
                <li className="flex items-start gap-5 sm:gap-2">
                  <span className="text-primary mt-2 sm:mt-1 text-3xl sm:text-base">•</span>
                  <span className="text-xl sm:text-base leading-relaxed"><strong>Accessibility:</strong> Making school management tools available to all institutions</span>
                </li>
                <li className="flex items-start gap-5 sm:gap-2">
                  <span className="text-primary mt-2 sm:mt-1 text-3xl sm:text-base">•</span>
                  <span className="text-xl sm:text-base leading-relaxed"><strong>Privacy:</strong> Protecting student and staff data with the highest standards</span>
                </li>
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
