/**
 * Hero Section Component
 * 
 * Landing page hero with headline, CTAs, and trust indicators
 */
import { useNavigate } from "react-router-dom";
import ArrowRightIcon from "@mui/icons-material/ArrowRight";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { Button } from "@/components/ui/button";

const ArrowRight = ArrowRightIcon;
const CheckCircle2 = CheckCircleIcon;

export function HeroSection() {
  const navigate = useNavigate();

  return (
    <section className="relative overflow-hidden border-b bg-gradient-to-b from-background via-background to-muted/20">
      <div className="absolute inset-0 bg-grid-pattern opacity-[0.02]" />
      <div className="container relative mx-auto px-4 sm:px-6 py-16 sm:py-20 md:py-32 lg:py-40">
        <div className="mx-auto max-w-6xl text-center">
          <div className="space-y-6 sm:space-y-8 flex flex-col items-center">
            <h1 className="text-4xl sm:text-4xl md:text-5xl lg:text-7xl xl:text-8xl font-bold tracking-tight animate-fade-in leading-tight">
              Modern School
              <br className="hidden sm:block" />
              <span className="sm:inline"> </span>management for
              <br />
              <span className="bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent animate-gradient">
                Africa
              </span>
            </h1>
            <p className="max-w-2xl text-lg sm:text-lg md:text-xl lg:text-2xl text-muted-foreground animate-fade-in leading-relaxed px-4" style={{ animationDelay: '0.1s' }}>
              Complete platform for student records, academic tracking, fee management,
              and real-time analytics. Built for reliability, works offline.
            </p>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center justify-center animate-fade-in w-full sm:w-auto px-4" style={{ animationDelay: '0.2s' }}>
              <Button
                size="lg"
                className="h-16 sm:h-14 px-10 sm:px-10 text-lg sm:text-base font-semibold shadow-md hover:shadow-lg transition-all duration-200 group min-h-[64px] sm:touch-target-sm w-full sm:w-auto"
                onClick={() => navigate("/school-admin/signup")}
              >
                Get Started Free
                <ArrowRight className="ml-3 sm:ml-2 h-6 w-6 sm:h-5 sm:w-5 group-hover:translate-x-1 transition-transform" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="h-16 sm:h-14 px-10 sm:px-10 text-lg sm:text-base font-semibold border-2 hover:bg-muted/50 transition-all duration-200 min-h-[64px] sm:touch-target-sm w-full sm:w-auto"
                onClick={() => navigate("/auth")}
              >
                Sign in
              </Button>
            </div>
            <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-5 sm:gap-x-8 sm:gap-y-3 text-sm sm:text-sm text-muted-foreground animate-fade-in px-4" style={{ animationDelay: '0.3s' }}>
              <span className="flex items-center gap-3 sm:gap-2 font-medium min-h-[48px] sm:min-h-0">
                <CheckCircle2 className="h-6 w-6 sm:h-4 sm:w-4 text-success flex-shrink-0" />
                Free up to 50 students
              </span>
              <span className="flex items-center gap-3 sm:gap-2 font-medium min-h-[48px] sm:min-h-0">
                <CheckCircle2 className="h-6 w-6 sm:h-4 sm:w-4 text-success flex-shrink-0" />
                No credit card required
              </span>
              <span className="flex items-center gap-3 sm:gap-2 font-medium min-h-[48px] sm:min-h-0">
                <CheckCircle2 className="h-6 w-6 sm:h-4 sm:w-4 text-success flex-shrink-0" />
                Works offline
              </span>
            </div>

            {/* Trust indicators */}
            <div className="mt-10 sm:mt-12 grid grid-cols-3 gap-6 sm:gap-8 md:gap-12 animate-fade-in w-full px-4" style={{ animationDelay: '0.4s' }}>
              <div className="text-center">
                <div className="text-3xl sm:text-3xl md:text-4xl font-bold text-foreground mb-2 sm:mb-1">500+</div>
                <div className="text-sm sm:text-sm text-muted-foreground">Schools</div>
              </div>
              <div className="text-center border-x border-border">
                <div className="text-3xl sm:text-3xl md:text-4xl font-bold text-foreground mb-2 sm:mb-1">50K+</div>
                <div className="text-sm sm:text-sm text-muted-foreground">Students</div>
              </div>
              <div className="text-center">
                <div className="text-3xl sm:text-3xl md:text-4xl font-bold text-foreground mb-2 sm:mb-1">99.9%</div>
                <div className="text-sm sm:text-sm text-muted-foreground">Uptime</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
