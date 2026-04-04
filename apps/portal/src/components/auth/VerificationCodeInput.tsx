import { useRef } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Box } from "@mui/material";

interface VerificationCodeInputProps {
  code: string[];
  setCode: (code: string[]) => void;
  isVerifying: boolean;
  onVerify: (codeString: string) => void;
  setError: (error: string | null) => void;
}

export function VerificationCodeInput({
  code,
  setCode,
  isVerifying,
  onVerify,
  setError,
}: VerificationCodeInputProps) {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const handleCodeChange = (index: number, value: string) => {
    if (value && !/^\d$/.test(value)) return;

    const newCode = [...code];
    newCode[index] = value;
    setCode(newCode);
    setError(null);

    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }

    if (newCode.every((digit) => digit !== "") && value) {
      onVerify(newCode.join(""));
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace") {
      if (!code[index] && index > 0) {
        inputRefs.current[index - 1]?.focus();
      } else {
        const newCode = [...code];
        newCode[index] = "";
        setCode(newCode);
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData("text").trim();

    if (/^\d{6}$/.test(pastedData)) {
      const newCode = pastedData.split("");
      setCode(newCode);
      setError(null);
      inputRefs.current[5]?.focus();
      onVerify(pastedData);
    }
  };

  return (
    <>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="code-0" sx={{ textAlign: 'center', display: 'block' }}>
          Enter Verification Code
        </Label>
        <Box
          sx={{ display: 'flex', justifyContent: 'center', gap: 1 }}
          onPaste={handlePaste}
        >
          {code.map((digit, index) => (
            <Input
              key={`code-input-${index}`}
              id={`code-${index}`}
              ref={(el) => (inputRefs.current[index] = el)}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              onChange={(e) => handleCodeChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              sx={{ width: 48, height: 56, textAlign: 'center', fontSize: '1.125rem', fontWeight: 600 }}
              disabled={isVerifying}
              aria-label={`Digit ${index + 1}`}
            />
          ))}
        </Box>
        <Box component="p" sx={{ fontSize: '0.75rem', textAlign: 'center', color: 'text.secondary' }}>
          Code expires in 24 hours
        </Box>
      </Box>

      <Button
        onClick={() => onVerify(code.join(""))}
        disabled={code.some((d) => !d) || isVerifying}
        sx={{ width: '100%' }}
      >
        {isVerifying && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
        {isVerifying ? "Verifying..." : "Verify Email"}
      </Button>
    </>
  );
}

interface ResendSectionProps {
  isResending: boolean;
  resendCooldown: number;
  onResend: () => void;
}

export function ResendSection({ isResending, resendCooldown, onResend }: ResendSectionProps) {
  return (
    <Box sx={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
        Didn't receive the code?
      </Box>
      <Button
        variant="link"
        onClick={onResend}
        disabled={isResending || resendCooldown > 0}
        sx={{ height: 'auto', p: 0 }}
      >
        {isResending ? (
          <>
            <CircularProgress sx={{ mr: 1, height: 12, width: 12, animation: 'spin 1s linear infinite' }} />
            Resending...
          </>
        ) : resendCooldown > 0 ? (
          `Resend code in ${resendCooldown}s`
        ) : (
          "Resend Code"
        )}
      </Button>
    </Box>
  );
}
