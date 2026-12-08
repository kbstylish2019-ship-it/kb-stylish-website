"use client";
import * as React from "react";
import { cn } from "@/lib/utils";
import { ChevronDown } from "lucide-react";

interface SpecialtyType {
  id: string;
  name: string;
  slug: string;
  category: string;
}

interface StylistFilterProps {
  categories: string[];
  specialtyTypes: SpecialtyType[];
  value: string;
  onChange: (value: string) => void;
}

export default function StylistFilter({ categories, specialtyTypes, value, onChange }: StylistFilterProps) {
  const [isSpecialtyOpen, setIsSpecialtyOpen] = React.useState(false);

  // Get display name for selected value
  const getDisplayName = () => {
    if (value === "All") return "All Stylists";
    
    // Check if it's a category
    if (categories.includes(value)) {
      return value.charAt(0).toUpperCase() + value.slice(1);
    }
    
    // Check if it's a specialty
    const specialty = specialtyTypes.find(st => st.id === value);
    return specialty ? specialty.name : value;
  };

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      {/* Category pills: one swipeable row, 44px tall */}
      <div className="snap-rail rail-fade -mx-1 min-w-0 flex-1 gap-2 px-1 pb-1">
        {categories.map((category) => (
          <button
            key={category}
            onClick={() => onChange(category)}
            aria-pressed={value === category}
            className={cn(
              "min-h-11 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors",
              value === category
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-white text-foreground/80 hover:border-primary/40"
            )}
          >
            {category === "All" ? "All" : category.charAt(0).toUpperCase() + category.slice(1)}
          </button>
        ))}
      </div>

      {/* Specialty Dropdown (clean) */}
      {specialtyTypes.length > 0 && (
        <div className="relative w-full sm:w-auto">
          <button
            onClick={() => setIsSpecialtyOpen(!isSpecialtyOpen)}
            className={cn(
              "flex min-h-11 w-full items-center justify-between gap-2 sm:w-auto sm:justify-start rounded-[10px] border px-4 text-sm font-medium transition-colors",
              specialtyTypes.some(st => st.id === value)
                ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
            )}
          >
            <span>
              {specialtyTypes.some(st => st.id === value) 
                ? getDisplayName() 
                : "Filter by Specialty"}
            </span>
            <ChevronDown className={cn(
              "h-4 w-4 transition-transform",
              isSpecialtyOpen && "rotate-180"
            )} />
          </button>

          {/* Dropdown Menu */}
          {isSpecialtyOpen && (
            <>
              {/* Backdrop */}
              <div 
                className="fixed inset-0 z-10" 
                onClick={() => setIsSpecialtyOpen(false)}
              />
              
              {/* Menu */}
              <div className="absolute right-0 z-20 mt-2 w-64 max-h-96 overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-xl">
                <div className="p-2">
                  {/* Clear filter */}
                  {specialtyTypes.some(st => st.id === value) && (
                    <button
                      onClick={() => {
                        onChange("All");
                        setIsSpecialtyOpen(false);
                      }}
                      className="w-full rounded-md px-3 py-2 text-left text-sm text-ink-muted hover:bg-gray-50"
                    >
                      Clear specialty filter
                    </button>
                  )}
                  
                  {/* Group by category */}
                  {["hair", "makeup", "nails", "spa", "bridal", "grooming"].map(cat => {
                    const categorySpecialties = specialtyTypes.filter(st => st.category === cat);
                    if (categorySpecialties.length === 0) return null;
                    
                    return (
                      <div key={cat} className="mt-2">
                        <p className="px-3 py-1 text-xs font-semibold uppercase text-gray-400">
                          {cat}
                        </p>
                        {categorySpecialties.map((specialty) => (
                          <button
                            key={specialty.id}
                            onClick={() => {
                              onChange(specialty.id);
                              setIsSpecialtyOpen(false);
                            }}
                            className={cn(
                              "w-full rounded-md px-3 py-2 text-left text-sm transition-colors",
                              value === specialty.id
                                ? "bg-emerald-50 text-emerald-700 font-medium"
                                : "text-gray-700 hover:bg-gray-50"
                            )}
                          >
                            {specialty.name}
                          </button>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
