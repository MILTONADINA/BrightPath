import React, { useState, useEffect } from "react";
import Box from "@mui/material/Box";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  debounceMs?: number;
}

export const SearchInput = React.memo(function SearchInput({
  value,
  onChange,
  placeholder = "Search...",
  className,
  debounceMs = 300,
}: SearchInputProps) {
  const [localValue, setLocalValue] = useState(value);

  useEffect(() => {
    setLocalValue(value);
  }, [value]);

  useEffect(() => {
    const timer = setTimeout(() => {
      onChange(localValue);
    }, debounceMs);

    return () => clearTimeout(timer);
  }, [localValue, debounceMs, onChange]);

  return (
    <Box sx={{ position: 'relative' }} className={className}>
      <SearchIcon sx={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', height: '1rem', width: '1rem', color: 'text.secondary', pointerEvents: 'none' }} />
      <Input
        value={localValue}
        onChange={(e) => setLocalValue(e.target.value)}
        placeholder={placeholder}
        sx={{ pl: 5, pr: 5 }}
      />
      {localValue && (
        <Button
          variant="ghost"
          size="icon"
          aria-label="Clear search"
          sx={{ position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)', height: 24, width: 24 }}
          onClick={() => {
            setLocalValue("");
            onChange("");
          }}
        >
          <CloseIcon sx={{ height: '1rem', width: '1rem' }} />
        </Button>
      )}
    </Box>
  );
});
