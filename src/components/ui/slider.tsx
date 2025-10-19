import * as React from "react";
import * as SliderPrimitive from "@radix-ui/react-slider";

import { cn } from "@/lib/utils";

const Slider = React.forwardRef<
  React.ElementRef<typeof SliderPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root>
>(({ className, ...props }, ref) => (
    <SliderPrimitive.Root
      ref={ref}
      className={cn("relative flex w-full touch-none select-none items-center py-4 sm:py-2", className)}
      {...props}
    >
      <SliderPrimitive.Track className="relative h-4 sm:h-2.5 w-full grow overflow-hidden rounded-full bg-secondary transition-colors">
        <SliderPrimitive.Range className="absolute h-full bg-primary transition-all" />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb className="block h-8 w-8 sm:h-6 sm:w-6 min-h-[32px] min-w-[32px] sm:min-h-[24px] sm:min-w-[24px] rounded-full border-2 border-primary bg-background ring-offset-background transition-all hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 touch-manipulation shadow-md" />
    </SliderPrimitive.Root>
));
Slider.displayName = SliderPrimitive.Root.displayName;

export { Slider };
