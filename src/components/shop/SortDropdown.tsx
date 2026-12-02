'use client';

import { useRouter } from 'next/navigation';

interface SortDropdownProps {
  currentSort: string;
}

export default function SortDropdown({ currentSort }: SortDropdownProps) {
  const router = useRouter();

  const handleSortChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const url = new URL(window.location.href);
    url.searchParams.set('sort', e.target.value);
    url.searchParams.delete('cursor');
    router.push(url.toString());
  };

  return (
    <select
      value={currentSort}
      onChange={handleSortChange}
      aria-label="Sort products"
      className="min-h-11 rounded-[10px] border border-input bg-white px-3 text-base focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/25 md:text-sm"
    >
      <option value="popularity">Popularity</option>
      <option value="newest">Newest first</option>
      <option value="price_low">Price: low to high</option>
      <option value="price_high">Price: high to low</option>
      <option value="name_asc">Name: A to Z</option>
      <option value="name_desc">Name: Z to A</option>
    </select>
  );
}
