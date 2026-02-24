/**
 * Help Center Page
 * Public help and documentation — no authentication required
 */

import { Link } from "react-router-dom";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { Button } from "@/components/ui/button";
import { HelpCenter } from "@/components/help/HelpCenter";

export default function HelpPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      <div className="container mx-auto px-6 sm:px-4 py-10 sm:py-8 max-w-5xl">
        <Button
          variant="ghost"
          className="mb-8 touch-manipulation min-h-[44px]"
          asChild
        >
          <Link to="/">
            <ArrowBackIcon className="mr-2 h-4 w-4" />
            Back to Home
          </Link>
        </Button>
        <HelpCenter />
      </div>
    </div>
  );
}

