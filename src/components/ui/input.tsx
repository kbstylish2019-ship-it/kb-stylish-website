import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * shadcn/ui Input (new-york): 10px radius, 44px tall, 16px text on phones (anything below 16px makes iOS Safari
 * zoom the page when the field is focused, which is part of why the old forms felt "not mobile responsive").
 */
const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      ref={ref}
      className={cn(
        "flex min-h-11 w-full rounded-[10px] border border-input bg-white px-3 py-2 text-base text-foreground shadow-xs transition-colors placeholder:text-muted-foreground/80 focus-visible:border-brand-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/25 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";

export { Input };
