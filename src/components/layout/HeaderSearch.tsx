"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

interface HeaderSearchProps {
  className?: string;
  /** Called after submit (used to close the phone menu sheet). */
  onSubmitted?: () => void;
  id?: string;
  /** "onBrand": sits on the blue bar - no grey border, gold button. */
  variant?: "default" | "onBrand";
  placeholder?: string;
}

/**
 * Daraz-style search: big input + navy button. Submits to /shop?q=<query> (the shop page reads `q`; the older
 * `search` param still works for existing links). Uses router.push, not a full page reload.
 */
export default function HeaderSearch({ className, onSubmitted, id = "site-search", variant = "default", placeholder = "Search facial kits, hair care, nail..." }: HeaderSearchProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    router.push(q ? `/shop?q=${encodeURIComponent(q)}` : "/shop");
    onSubmitted?.();
  };

  return (
    <form onSubmit={submit} role="search" className={cn("flex w-full", className)}>
      <label htmlFor={id} className="sr-only">
        Search products
      </label>
      <input
        id={id}
        type="search"
        enterKeyHint="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        className={cn(
          "h-11 min-w-0 flex-1 rounded-l-full border border-r-0 bg-white px-4",
          variant === "onBrand" ? "border-transparent" : "border-input",
          "text-base text-foreground placeholder:text-muted-foreground/80 focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/25 md:text-sm"
        )}
      />
      <button
        type="submit"
        aria-label="Search"
        className={cn(
          "flex h-11 w-12 shrink-0 items-center justify-center rounded-r-full transition-colors md:w-14",
          variant === "onBrand"
            ? "bg-gold text-brand hover:bg-[var(--kb-gold-bright)]"
            : "bg-primary text-primary-foreground hover:bg-primary/90"
        )}
      >
        <Search className="h-5 w-5" />
      </button>
    </form>
  );
}
