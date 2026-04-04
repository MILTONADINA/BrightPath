/**
 * Select Component
 * Pure MUI implementation — no Radix UI, no Tailwind, no cn()
 * API-compatible with shadcn/ui Select:
 *   <Select value onValueChange>
 *     <SelectTrigger><SelectValue placeholder /></SelectTrigger>
 *     <SelectContent>
 *       <SelectItem value="x">Label</SelectItem>
 *     </SelectContent>
 *   </Select>
 *
 * Implementation strategy:
 *   - SelectContent/SelectItem render nothing — they register items into context
 *   - SelectTrigger/SelectValue register placeholder/aria props into context
 *   - Select renders the single MUI <Select> with collected items as <MenuItem>s
 */

import * as React from "react";
import Box from "@mui/material/Box";
import MuiFormControl from "@mui/material/FormControl";
import MuiSelect from "@mui/material/Select";
import MuiMenuItem from "@mui/material/MenuItem";
import MuiInputLabel from "@mui/material/InputLabel";
import Divider from "@mui/material/Divider";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";

// ─── Context ─────────────────────────────────────────────────────────────────

interface SelectItem {
  value: string;
  label: React.ReactNode;
  disabled?: boolean;
}

interface SelectContextValue {
  value: string;
  onValueChange: (value: string) => void;
  registerItem: (item: SelectItem) => void;
  items: SelectItem[];
  placeholder: string;
  inputId?: string;
  labelId?: string;
  ariaLabel?: string;
  // setters used by sub-components
  setPlaceholder: (p: string) => void;
  setInputId: (id: string) => void;
  setLabelId: (id: string) => void;
  setAriaLabel: (l: string) => void;
}

const SelectContext = React.createContext<SelectContextValue>({
  value: "",
  onValueChange: () => {},
  registerItem: () => {},
  items: [],
  placeholder: "",
  setPlaceholder: () => {},
  setInputId: () => {},
  setLabelId: () => {},
  setAriaLabel: () => {},
});

// ─── Select (root) ────────────────────────────────────────────────────────────

interface SelectProps {
  children: React.ReactNode;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  className?: string;
}

const Select = ({
  children,
  value,
  defaultValue,
  onValueChange,
  disabled,
  className,
}: SelectProps) => {
  const [internalValue, setInternalValue] = React.useState(defaultValue ?? "");
  const [items, setItems] = React.useState<SelectItem[]>([]);
  const [placeholder, setPlaceholder] = React.useState("");
  const [inputId, setInputId] = React.useState<string | undefined>();
  const [labelId, setLabelId] = React.useState<string | undefined>();
  const [ariaLabel, setAriaLabel] = React.useState<string | undefined>();

  const currentValue = value !== undefined ? value : internalValue;

  const handleChange = React.useCallback(
    (newValue: string) => {
      if (value === undefined) {
        setInternalValue(newValue);
      }
      onValueChange?.(newValue);
    },
    [value, onValueChange],
  );

  const registerItem = React.useCallback((item: SelectItem) => {
    setItems((prev) => {
      const existingIndex = prev.findIndex((i) => i.value === item.value);
      if (existingIndex >= 0) {
        // Update label/disabled if changed (e.g., async data load)
        const existing = prev[existingIndex];
        if (existing.label === item.label && existing.disabled === item.disabled) return prev;
        const updated = [...prev];
        updated[existingIndex] = item;
        return updated;
      }
      return [...prev, item];
    });
  }, []);

  const contextValue = React.useMemo<SelectContextValue>(
    () => ({
      value: currentValue,
      onValueChange: handleChange,
      registerItem,
      items,
      placeholder,
      inputId,
      labelId,
      ariaLabel,
      setPlaceholder,
      setInputId: (id: string) => setInputId(id),
      setLabelId: (id: string) => setLabelId(id),
      setAriaLabel: (l: string) => setAriaLabel(l),
    }),
    [currentValue, handleChange, registerItem, items, placeholder, inputId, labelId, ariaLabel],
  );

  return (
    <SelectContext.Provider value={contextValue}>
      {/* Render children first so SelectItem registrations happen before MUI Select renders */}
      <MuiFormControl fullWidth disabled={disabled} size="small" className={className}>
        {/* Invisible render pass — collects items and trigger props */}
        <Box sx={{ display: "none" }}>{children}</Box>

        {/* Actual MUI Select, populated from collected items */}
        <MuiSelect
          id={inputId}
          labelId={labelId}
          value={currentValue}
          onChange={(e) => handleChange(e.target.value as string)}
          displayEmpty
          IconComponent={KeyboardArrowDownIcon}
          inputProps={{ "aria-label": ariaLabel }}
          renderValue={(selected) => {
            if (!selected) {
              return (
                <Box component="span" sx={{ opacity: 0.54 }}>
                  {placeholder || "Select…"}
                </Box>
              );
            }
            const item = items.find((i) => i.value === selected);
            return item?.label ?? selected;
          }}
          sx={{
            "& .MuiSelect-select": {
              display: "flex",
              alignItems: "center",
            },
          }}
        >
          {items.map((item) => (
            <MuiMenuItem
              key={item.value}
              value={item.value}
              disabled={item.disabled}
            >
              {item.label}
            </MuiMenuItem>
          ))}
        </MuiSelect>
      </MuiFormControl>
    </SelectContext.Provider>
  );
};

// ─── SelectGroup ──────────────────────────────────────────────────────────────

const SelectGroup = ({ children }: { children: React.ReactNode }) => (
  <>{children}</>
);

// ─── SelectValue ──────────────────────────────────────────────────────────────

interface SelectValueProps {
  placeholder?: string;
}

const SelectValue = ({ placeholder }: SelectValueProps) => {
  const { setPlaceholder } = React.useContext(SelectContext);

  React.useEffect(() => {
    if (placeholder) {
      setPlaceholder(placeholder);
    }
  }, [placeholder, setPlaceholder]);

  return null;
};

// ─── SelectTrigger ────────────────────────────────────────────────────────────

interface SelectTriggerProps {
  children?: React.ReactNode;
  className?: string;
  id?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
}

const SelectTrigger = React.forwardRef<HTMLDivElement, SelectTriggerProps>(
  (
    {
      children,
      id,
      "aria-label": ariaLabel,
      "aria-labelledby": ariaLabelledBy,
    },
    _ref,
  ) => {
    const { setInputId, setAriaLabel, setLabelId } =
      React.useContext(SelectContext);

    React.useEffect(() => {
      if (id) setInputId(id);
    }, [id, setInputId]);

    React.useEffect(() => {
      if (ariaLabel) setAriaLabel(ariaLabel);
    }, [ariaLabel, setAriaLabel]);

    React.useEffect(() => {
      if (ariaLabelledBy) setLabelId(ariaLabelledBy);
    }, [ariaLabelledBy, setLabelId]);

    // Render children so SelectValue can register its placeholder
    return <>{children}</>;
  },
);
SelectTrigger.displayName = "SelectTrigger";

// ─── SelectContent ────────────────────────────────────────────────────────────

interface SelectContentProps {
  children: React.ReactNode;
  className?: string;
  position?: "popper" | "item-aligned";
}

const SelectContent = React.forwardRef<HTMLDivElement, SelectContentProps>(
  ({ children }) => {
    // Render children so SelectItems can register themselves
    return <>{children}</>;
  },
);
SelectContent.displayName = "SelectContent";

// ─── SelectLabel ──────────────────────────────────────────────────────────────

interface SelectLabelProps {
  children: React.ReactNode;
  className?: string;
}

const SelectLabel = React.forwardRef<HTMLLabelElement, SelectLabelProps>(
  ({ children, ...props }, ref) => (
    <MuiInputLabel ref={ref} {...props}>
      {children}
    </MuiInputLabel>
  ),
);
SelectLabel.displayName = "SelectLabel";

// ─── SelectItem ───────────────────────────────────────────────────────────────

interface SelectItemProps {
  children: React.ReactNode;
  value: string;
  disabled?: boolean;
  className?: string;
}

const SelectItem = React.forwardRef<HTMLLIElement, SelectItemProps>(
  ({ children, value, disabled }, _ref) => {
    const { registerItem } = React.useContext(SelectContext);

    React.useEffect(() => {
      registerItem({ value, label: children, disabled });
    }, [value, children, disabled, registerItem]);

    return null;
  },
);
SelectItem.displayName = "SelectItem";

// ─── SelectSeparator ─────────────────────────────────────────────────────────

interface SelectSeparatorProps {
  className?: string;
}

const SelectSeparator = React.forwardRef<HTMLHRElement, SelectSeparatorProps>(
  (_props, _ref) => <Divider />,
);
SelectSeparator.displayName = "SelectSeparator";

// ─── Scroll stubs (not needed for MUI, kept for API compatibility) ─────────────

const SelectScrollUpButton = () => null;
const SelectScrollDownButton = () => null;

// ─── Exports ──────────────────────────────────────────────────────────────────

export {
  Select,
  SelectGroup,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectLabel,
  SelectItem,
  SelectSeparator,
  SelectScrollUpButton,
  SelectScrollDownButton,
};
