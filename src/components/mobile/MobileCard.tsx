import { ReactNode } from "react";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface MobileCardProps {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
  onClick?: () => void;
  showArrow?: boolean;
  className?: string;
}

export function MobileCard({
  title,
  icon,
  children,
  onClick,
  showArrow = false,
  className,
}: MobileCardProps) {
  return (
    <Card
      className={cn(
        "transition-all",
        onClick && "cursor-pointer hover:shadow-md active:scale-98",
        className
      )}
      onClick={onClick}
    >
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between text-base">
          <div className="flex items-center gap-2">
            {icon}
            {title}
          </div>
          {showArrow && <ChevronRightIcon className="h-5 w-5 text-muted-foreground" />}
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">{children}</CardContent>
    </Card>
  );
}