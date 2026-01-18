/**
 * Select Component
 * Migrated from Radix UI to Material UI
 * Provides shadcn/ui-like API while using pure MUI internally
 */

import * as React from "react";
import MuiFormControl from "@mui/material/FormControl";
import MuiSelect from "@mui/material/Select";
import MuiMenuItem from "@mui/material/MenuItem";
import MuiInputLabel from "@mui/material/InputLabel";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import { cn } from "@/lib/utils";

// Context for sharing select state and collecting items
interface SelectItem {
  value: string;
  label: React.ReactNode;
  disabled?: boolean;
}

interface SelectContextValue {
  value?: string;
  onValueChange?: (value: string) => void;
  registerItem: (item: SelectItem) => void;
  items: SelectItem[];
  placeholder?: string;
  inputId?: string;
  labelId?: string;
  ariaLabel?: string;
}

const SelectContext = React.createContext<SelectContextValue>({
  onValueChange: () => {},
  registerItem: () => {},
  items: [],
});

interface SelectProps {
  children: React.ReactNode;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
}

const Select = ({ children, value, defaultValue, onValueChange, disabled }: SelectProps) => {
  const [internalValue, setInternalValue] = React.useState(defaultValue || "");
  const [items, setItems] = React.useState<SelectItem[]>([]);
  const [placeholder, setPlaceholder] = React.useState<string>("");
  const [inputId, setInputId] = React.useState<string | undefined>();
  const [labelId, setLabelId] = React.useState<string | undefined>();
  const [ariaLabel, setAriaLabel] = React.useState<string | undefined>();
  
  const currentValue = value !== undefined ? value : internalValue;
  
  const handleChange = React.useCallback((newValue: string) => {
    if (value === undefined) {
      setInternalValue(newValue);
    }
    onValueChange?.(newValue);
  }, [value, onValueChange]);

  const registerItem = React.useCallback((item: SelectItem) => {
    setItems(prev => {
      if (prev.some(i => i.value === item.value)) return prev;
      return [...prev, item];
    });
  }, []);

  const contextValue = React.useMemo(() => ({
    value: currentValue,
    onValueChange: handleChange,
    registerItem,
    items,
    placeholder,
    inputId,
    labelId,
    ariaLabel,
    setPlaceholder,
    setInputId,
    setLabelId,
    setAriaLabel,
  }), [currentValue, handleChange, registerItem, items, placeholder, inputId, labelId, ariaLabel]);
  
  return (
    <SelectContext.Provider value={contextValue}>
      <MuiFormControl fullWidth disabled={disabled} size="small">
        {children}
        {/* Render the actual MUI Select with collected items */}
        <MuiSelect
          id={inputId}
          labelId={labelId}
          value={currentValue || ""}
          onChange={(e) => handleChange(e.target.value as string)}
          displayEmpty
          IconComponent={KeyboardArrowDownIcon}
          inputProps={{
            "aria-label": ariaLabel,
          }}
          renderValue={(selected) => {
            if (!selected) {
              return <span style={{ opacity: 0.5 }}>{placeholder || "Select..."}</span>;
            }
            const item = items.find(i => i.value === selected);
            return item?.label || selected;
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

const SelectGroup = ({ children }: { children: React.ReactNode }) => (
  <>{children}</>
);

interface SelectValueProps {
  placeholder?: string;
}

const SelectValue = ({ placeholder }: SelectValueProps) => {
  const context = React.useContext(SelectContext);
  // Just register placeholder - the actual select rendering happens in Select
  React.useEffect(() => {
    if (placeholder && 'setPlaceholder' in context) {
      (context as { setPlaceholder: (p: string) => void }).setPlaceholder(placeholder);
    }
  }, [placeholder, context]);
  return null; // Don't render anything - placeholder is in MuiSelect renderValue
};

interface SelectTriggerProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
  id?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
}

const SelectTrigger = React.forwardRef<HTMLDivElement, SelectTriggerProps>(
  ({ children, id, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledBy }, _ref) => {
    const context = React.useContext(SelectContext);
    
    // Register trigger props
    React.useEffect(() => {
      if (id && 'setInputId' in context) {
        (context as { setInputId: (id: string) => void }).setInputId(id);
      }
      if (ariaLabel && 'setAriaLabel' in context) {
        (context as { setAriaLabel: (l: string) => void }).setAriaLabel(ariaLabel);
      }
      if (ariaLabelledBy && 'setLabelId' in context) {
        (context as { setLabelId: (l: string) => void }).setLabelId(ariaLabelledBy);
      }
    }, [id, ariaLabel, ariaLabelledBy, context]);
    
    // Process children to extract placeholder
    React.Children.forEach(children, (child) => {
      // Child processing is handled by SelectValue
    });
    
    return null; // Don't render - the MuiSelect is rendered in Select parent
  }
);
SelectTrigger.displayName = "SelectTrigger";

const SelectScrollUpButton = () => null;
const SelectScrollDownButton = () => null;

interface SelectContentProps {
  children: React.ReactNode;
  className?: string;
  position?: "popper" | "item-aligned";
}

const SelectContent = React.forwardRef<HTMLDivElement, SelectContentProps>(
  ({ children }) => {
    // Just render children to allow SelectItems to register themselves
    return <>{children}</>;
  }
);
SelectContent.displayName = "SelectContent";

interface SelectLabelProps {
  children: React.ReactNode;
  className?: string;
}

const SelectLabel = React.forwardRef<HTMLLabelElement, SelectLabelProps>(
  ({ className, children, ...props }, ref) => (
    <MuiInputLabel
      ref={ref}
      className={cn("py-1.5 pl-8 pr-2 text-sm font-semibold", className)}
      {...props}
    >
      {children}
    </MuiInputLabel>
  )
);
SelectLabel.displayName = "SelectLabel";

interface SelectItemProps {
  children: React.ReactNode;
  value: string;
  disabled?: boolean;
  className?: string;
}

const SelectItem = React.forwardRef<HTMLLIElement, SelectItemProps>(
  ({ children, value, disabled }, _ref) => {
    const { registerItem } = React.useContext(SelectContext);
    
    // Register this item with the parent Select
    React.useEffect(() => {
      registerItem({ value, label: children, disabled });
    }, [value, children, disabled, registerItem]);
    
    return null; // Don't render - items are rendered by MuiSelect in parent
  }
);
SelectItem.displayName = "SelectItem";

interface SelectSeparatorProps {
  className?: string;
}

const SelectSeparator = React.forwardRef<HTMLHRElement, SelectSeparatorProps>(
  ({ className, ...props }, ref) => (
    <hr
      ref={ref}
      className={cn("-mx-1 my-1 h-px bg-muted", className)}
      {...props}
    />
  )
);
SelectSeparator.displayName = "SelectSeparator";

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
