/**
 * Skip to Content Link Component
 *
 * Provides keyboard navigation shortcut to skip to main content.
 * Hidden by default, visible on focus (Tab key).
 *
 * WCAG 2.2 Level A requirement for keyboard accessibility.
 */

interface SkipToContentProps {
  /**
   * ID of the main content element to skip to
   * @default "main-content"
   */
  targetId?: string;

  /**
   * Link text
   * @default "Skip to main content"
   */
  label?: string;

  /**
   * Additional CSS classes
   */
  className?: string;
}

export function SkipToContent({
  targetId = "main-content",
  label = "Skip to main content",
  className = "",
}: SkipToContentProps) {
  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const target = document.getElementById(targetId);
    if (target) {
      target.focus();
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <a
      href={`#${targetId}`}
      onClick={handleClick}
      className={`
        sr-only
        focus:not-sr-only
        focus:absolute
        focus:top-4
        focus:left-4
        focus:z-[9999]
        focus:px-4
        focus:py-2
        focus:bg-primary
        focus:text-primary-foreground
        focus:rounded-md
        focus:shadow-lg
        focus:outline-none
        focus:ring-2
        focus:ring-ring
        focus:ring-offset-2
        focus:font-medium
        transition-all
        duration-200
        ${className}
      `.trim()}
    >
      {label}
    </a>
  );
}

