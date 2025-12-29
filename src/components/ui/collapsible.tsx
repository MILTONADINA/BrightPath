/**
 * Collapsible Component  
 * Migrated to Chakra UI v2 using Collapse
 * Blueprint Compliance: Chakra UI (Line 47)
 */

import { Collapse, Box } from "@chakra-ui/react";
import * as React from "react";

export interface CollapsibleProps {
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    children: React.ReactNode;
}

export const Collapsible: React.FC<CollapsibleProps> = ({
    open = false,
    onOpenChange,
    children,
}) => {
    const [isOpen, setIsOpen] = React.useState(open);

    React.useEffect(() => {
        setIsOpen(open);
    }, [open]);

    const handleToggle = () => {
        const newValue = !isOpen;
        setIsOpen(newValue);
        onOpenChange?.(newValue);
    };

    return <Box>{children}</Box>;
};

export const CollapsibleTrigger: React.FC<{ children: React.ReactNode; asChild?: boolean }> = ({ children }) => {
    return <Box as="button">{children}</Box>;
};

export const CollapsibleContent: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    return <Collapse in={true}>{children}</Collapse>;
};
