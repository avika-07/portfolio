import * as React from "react";
import Link from "next/link";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium",
    "cursor-pointer select-none",
    "transition-[background-color,color,border-color,transform] duration-[240ms] [transition-timing-function:var(--ease-out-ui)]",
    "active:scale-[0.97] active:duration-[150ms]",
    "disabled:pointer-events-none disabled:opacity-50",
    "focus-visible:outline-2 focus-visible:outline-offset-3",
    "min-h-[44px]",
  ].join(" "),
  {
    variants: {
      variant: {
        /** Primary Von Restorff accent button */
        primary:
          "bg-[var(--accent)] text-[var(--accent-ink)] focus-visible:outline-[var(--accent)] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[var(--accent-hover)]",
        /** Secondary high-contrast outline for dark sections */
        secondary:
          "border border-[var(--border-dark-strong)] bg-transparent text-[var(--ink-on-dark)] focus-visible:outline-[var(--accent)] [@media(hover:hover)_and_(pointer:fine)]:hover:border-[var(--ink-on-dark)] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[rgb(242_239_233/0.08)]",
        /** High-contrast dark pill for light sections */
        dark:
          "bg-[var(--bg-dark)] text-[var(--ink-on-dark)] focus-visible:outline-[var(--bg-dark)] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[var(--bg-dark-elevated)]",
        /** Light pill (used inside dark imagery banners) */
        cream:
          "bg-[var(--bg-light)] text-[var(--bg-dark)] focus-visible:outline-[var(--accent)] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[var(--bg-light-elevated)]",
        /** Subtle ghost link button */
        ghost:
          "bg-transparent text-[var(--ink-on-dark)] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[rgb(242_239_233/0.08)]",
      },
      size: {
        default: "px-6 py-2.5 text-[15px] leading-none",
        lg: "px-7 py-3.5 text-[15px] leading-none",
        sm: "min-h-[40px] px-4 py-2 text-[14px] leading-none",
        /** Optical padding: slightly tighter on the icon side */
        withTrailingIcon: "pl-6 pr-2 py-2 text-[15px] leading-none",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export interface ButtonLinkProps
  extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href">,
    VariantProps<typeof buttonVariants> {
  href: string;
}

export function ButtonLink({
  className,
  variant,
  size,
  href,
  ...props
}: ButtonLinkProps) {
  return (
    <Link
      href={href}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { buttonVariants };
