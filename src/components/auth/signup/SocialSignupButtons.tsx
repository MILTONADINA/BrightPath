import { Button } from "@/components/ui/button";
import { FcGoogle } from "react-icons/fc";
import { FaMicrosoft, FaFacebook, FaXTwitter } from "react-icons/fa6";

interface SocialSignupButtonsProps {
  onSocialSignup: (provider: "google" | "azure" | "facebook" | "twitter") => void;
}

export function SocialSignupButtons({ onSocialSignup }: SocialSignupButtonsProps) {
  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => onSocialSignup("google")}
          className="w-full h-11 sm:h-12 text-sm sm:text-base touch-manipulation"
        >
          <FcGoogle className="mr-1 sm:mr-2 h-4 w-4 sm:h-5 sm:w-5" />
          <span className="hidden sm:inline">Google</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => onSocialSignup("azure")}
          className="w-full h-11 sm:h-12 text-sm sm:text-base touch-manipulation"
        >
          <FaMicrosoft className="mr-1 sm:mr-2 h-4 w-4 text-[#00A4EF]" />
          <span className="hidden sm:inline">Microsoft</span>
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => onSocialSignup("facebook")}
          className="w-full h-11 sm:h-12 touch-manipulation"
          aria-label="Sign up with Facebook"
        >
          <FaFacebook
            className="h-4 w-4 sm:h-5 sm:w-5 text-[#1877F2]"
            aria-hidden="true"
          />
          <span className="sr-only">Facebook</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => onSocialSignup("twitter")}
          aria-label="Sign up with Twitter"
          className="w-full h-11 sm:h-12 touch-manipulation"
        >
          <FaXTwitter
            className="h-4 w-4 sm:h-5 sm:w-5"
            aria-hidden="true"
          />
          <span className="sr-only">Twitter</span>
        </Button>
      </div>
    </>
  );
}
