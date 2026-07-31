import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import Index from "@/pages/Index";

/**
 * Preserve the established returning-user redirect when the full authenticated
 * shell is active. First-time visitors render Index directly from App.tsx and
 * do not pay the auth/session startup cost.
 */
export default function SessionAwareIndex() {
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      navigate("/auth", { replace: true });
    }
  }, [navigate, user]);

  return <Index />;
}
