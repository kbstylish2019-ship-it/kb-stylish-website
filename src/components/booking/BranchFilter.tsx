"use client";

import * as React from "react";
import { MapPin } from "lucide-react";
import type { KBBranch } from "@/lib/apiClient";

interface BranchFilterProps {
  branches: KBBranch[];
  selectedBranch: string | null;
  onBranchChange: (branchId: string | null) => void;
  className?: string;
}

export default function BranchFilter({
  branches,
  selectedBranch,
  onBranchChange,
  className = ""
}: BranchFilterProps) {
  return (
    <div className={`space-y-2 ${className}`}>
      <label htmlFor="branch-filter" className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <MapPin className="h-4 w-4 text-brand-blue" />
        Salon branch
      </label>

      <select
        id="branch-filter"
        value={selectedBranch || ''}
        onChange={(e) => onBranchChange(e.target.value || null)}
        className="min-h-11 w-full rounded-[10px] border border-input bg-white px-3 text-base text-foreground transition-colors focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/25 md:text-sm"
      >
        <option value="">All locations</option>
        {branches.map((branch) => (
          <option key={branch.id} value={branch.id}>
            {branch.name}
            {branch.address && ` - ${branch.address}`}
          </option>
        ))}
      </select>
      
      {selectedBranch && (
        <div className="text-xs text-muted-foreground">
          {(() => {
            const branch = branches.find(b => b.id === selectedBranch);
            return branch ? `Showing stylists from ${branch.name}` : '';
          })()}
        </div>
      )}
    </div>
  );
}
