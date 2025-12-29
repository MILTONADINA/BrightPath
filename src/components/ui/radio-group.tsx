/**
 * RadioGroup Component
 * Migrated from Radix UI to Chakra UI
 * Blueprint Compliance: Chakra UI (Line 47)
 */

import { RadioGroup as ChakraRadioGroup, Radio, RadioGroupProps as ChakraRadioGroupProps } from "@chakra-ui/react";
import * as React from "react";

// Export RadioGroup with Radix-compatible API
export const RadioGroup = ChakraRadioGroup;

// Export RadioGroupItem as an alias for Radio
export const RadioGroupItem = Radio;
