/**
 * Select Component
 * Pure MUI implementation — no Radix UI, no Tailwind, no cn()
 * API-compatible with shadcn/ui Select.
 *
 * Split into:
 *   - SelectContext.tsx — context + root Select component
 *   - SelectParts.tsx  — sub-components (Trigger, Content, Item, etc.)
 *   - select.tsx       — re-exports (this file)
 */

export { Select } from "./SelectContext";
export {
  SelectGroup,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectLabel,
  SelectItem,
  SelectSeparator,
  SelectScrollUpButton,
  SelectScrollDownButton,
} from "./SelectParts";
