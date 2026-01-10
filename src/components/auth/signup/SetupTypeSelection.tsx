import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import ApartmentIcon from "@mui/icons-material/Apartment";
import BusinessIcon from "@mui/icons-material/Business";
import { cn } from "@/lib/utils";

interface SetupTypeSelectionProps {
  onSelectType: (type: "standalone" | "group") => void;
}

export function SetupTypeSelection({ onSelectType }: SetupTypeSelectionProps) {
  const navigate = useNavigate();

  return (
    <div className="space-y-4 sm:space-y-5">
      <p className="text-sm sm:text-base text-muted-foreground text-center mb-4 sm:mb-6">
        Choose how you want to set up your account
      </p>

      <div className="grid gap-3 sm:gap-4">
        <Card
          className={cn(
            "cursor-pointer transition-all hover:border-primary hover:shadow-md touch-manipulation",
            "border-2"
          )}
          onClick={() => onSelectType("standalone")}
        >
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-start gap-3 sm:gap-4">
              <div className="p-2 sm:p-3 rounded-lg bg-primary/10 shrink-0">
                <ApartmentIcon className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-base sm:text-lg mb-1 sm:mb-2">
                  Standalone School
                </h3>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Perfect for individual schools. Set up and manage a
                  single school with full administrative control.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card
          className={cn(
            "cursor-pointer transition-all hover:border-primary hover:shadow-md touch-manipulation",
            "border-2"
          )}
          onClick={() => onSelectType("group")}
        >
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-start gap-3 sm:gap-4">
              <div className="p-2 sm:p-3 rounded-lg bg-primary/10 shrink-0">
                <BusinessIcon className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-base sm:text-lg mb-1 sm:mb-2">
                  Group of Schools
                </h3>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Ideal for managing multiple schools under one
                  organization with centralized oversight and reporting.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 sm:mt-6 text-center">
        <Button
          type="button"
          variant="link"
          className="text-sm sm:text-base touch-target-sm"
          onClick={() => navigate("/auth")}
        >
          Already have an account? Sign in
        </Button>
      </div>
    </div>
  );
}
