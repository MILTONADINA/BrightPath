import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

export default function OwnerBilling() {
  const navigate = useNavigate();
  
  useEffect(() => {
    // Redirect to owner console with billing tab
    navigate("/owner/console?tab=billing", { replace: true });
  }, [navigate]);
  
  return null;
}
