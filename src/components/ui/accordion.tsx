/**
 * Accordion Component
 * Migrated from Radix UI to Chakra UI v2
 * Blueprint Compliance: Chakra UI (Line 47)
 */

import {
  Accordion as ChakraAccordion,
  AccordionItem as ChakraAccordionItem,
  AccordionButton,
  AccordionPanel,
  AccordionIcon as ChakraAccordionIcon,
} from "@chakra-ui/react";

export const Accordion = ChakraAccordion;
export const AccordionItem = ChakraAccordionItem;
export const AccordionTrigger = AccordionButton;
export const AccordionContent = AccordionPanel;
export const AccordionIcon = ChakraAccordionIcon;
