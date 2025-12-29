/**
 * Aspect Ratio Component
 * Migrated from Radix UI to Chakra UI
 * Blueprint Compliance: Chakra UI (Line 47)
 */

import { AspectRatio as ChakraAspectRatio } from "@chakra-ui/react";
import * as React from "react";

export interface AspectRatioProps {
    ratio?: number;
    children: React.ReactNode;
}

export const AspectRatio = ({ ratio = 16 / 9, children, ...props }: AspectRatioProps) => {
    return (
        <ChakraAspectRatio ratio={ratio} {...props}>
            {children}
        </ChakraAspectRatio>
    );
};
