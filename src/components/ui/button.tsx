import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * shadcn/ui Button (new-york) with KB brand tokens.
 *
 * Backward compatible with the old hand-rolled button (SupportForm, SupportTicketManager use
 * variant default|outline|ghost|link and size sm|md|lg) - those keep working, they just look on-brand now.
 * Every size has a >= 44px tap target on phones (DESIGN-SYSTEM.md: tap target >= 44x44), except `sm`
 * which is only for dense desktop toolbars - use `default`/`lg` in customer flows.
 */
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90",
        brand: "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90",
        destructive: "bg-destructive text-white shadow-sm hover:bg-destructive/90",
        outline: "border border-border bg-white text-foreground hover:bg-muted",
        "outline-brand": "border-2 border-primary bg-white text-primary hover:bg-primary hover:text-primary-foreground",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        gold: "bg-gold text-gold-ink shadow-sm hover:bg-gold-bright",
        ghost: "text-foreground hover:bg-muted",
        link: "text-brand-blue underline-offset-4 hover:underline",
      },
      size: {
        default: "min-h-11 px-4 py-2",
        md: "min-h-11 px-4 py-2",
        sm: "min-h-9 px-3 py-1.5 text-sm",
        lg: "min-h-12 px-6 py-3 text-base",
        xl: "min-h-14 px-8 text-base",
        icon: "h-11 w-11",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
