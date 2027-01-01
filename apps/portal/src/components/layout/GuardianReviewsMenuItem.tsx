import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { useAuth } from "@/contexts/AuthContext";
import { currentSchoolOf } from "@/lib/auth/current-school";
import { readReviews } from "@/components/identity/guardian-review-api";

/**
 * Feature 21 P3-34: offered only to someone the reviewers' list itself admits,
 * that is a holder of the school's stored guardian review grant.
 */
export function GuardianReviewsMenuItem() {
  const navigate = useNavigate();
  const auth = useAuth();
  const school = currentSchoolOf(auth.profile, auth.grantSchools ?? []);
  const [admitted, setAdmitted] = useState("");

  useEffect(() => {
    if (!school) return;
    let current = true;
    void readReviews(school, { view: "cases", limit: 1 })
      .then(() => {
        if (current) setAdmitted(school);
      })
      .catch(() => {
        // Refused or unreachable: the entry stays hidden.
      });
    return () => {
      current = false;
    };
  }, [school]);

  if (!school || admitted !== school) return null;
  return (
    <DropdownMenuItem onClick={() => void navigate("/identity/guardian-reviews")}>
      Guardian reviews
    </DropdownMenuItem>
  );
}
