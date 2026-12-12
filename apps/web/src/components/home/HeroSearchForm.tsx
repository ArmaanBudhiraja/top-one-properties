'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Search } from 'lucide-react';
import { ListingType } from '@top-one/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PublicPropertyCategory } from '@/lib/api/properties';

const FALLBACK_CATEGORY_OPTIONS = [
  { slug: 'residential-properties', name: 'Residential Properties' },
  { slug: 'commercial-properties', name: 'Commercial Properties' },
  { slug: 'residential-plots', name: 'Residential Plots' },
  { slug: 'commercial-plots', name: 'Commercial Plots' },
  { slug: 'agricultural-land', name: 'Agricultural Land' },
  { slug: 'other', name: 'Other' },
];

export function HeroSearchForm({
  categories = [],
}: {
  categories?: PublicPropertyCategory[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [listingType, setListingType] = useState('all');

  const categoryOptions =
    categories.length > 0 ? categories : FALLBACK_CATEGORY_OPTIONS;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (category !== 'all') params.set('category', category);
    if (listingType !== 'all') params.set('listingType', listingType);
    const qs = params.toString();
    router.push(qs ? `/properties?${qs}` : '/properties');
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Property search"
      className="grid gap-3 rounded-lg border border-brand-gold/35 bg-brand-black/85 p-3 shadow-2xl backdrop-blur-md sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_auto]"
    >
      <div>
        <label htmlFor="hero-search-q" className="sr-only">
          Search location or keyword
        </label>
        <Input
          id="hero-search-q"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Sector 7, Model Town, Manav Chowk..."
          className="border-white/15 bg-brand-charcoal text-brand-white placeholder:text-neutral-400"
        />
      </div>

      <div>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger
            aria-label="Property category"
            className="border-white/15 bg-brand-charcoal text-brand-white"
          >
            <SelectValue placeholder="All Categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categoryOptions.map((cat) => (
              <SelectItem key={cat.slug} value={cat.slug}>
                {cat.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div>
        <Select value={listingType} onValueChange={setListingType}>
          <SelectTrigger
            aria-label="Transaction type"
            className="border-white/15 bg-brand-charcoal text-brand-white"
          >
            <SelectValue placeholder="Buy, Rent or Lease" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Buy, Rent or Lease</SelectItem>
            <SelectItem value={ListingType.SALE}>For Sale</SelectItem>
            <SelectItem value={ListingType.RENT}>For Rent</SelectItem>
            <SelectItem value={ListingType.LEASE}>For Lease</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Button type="submit" variant="gold" size="lg" className="h-11 px-6">
        <Search className="h-4 w-4" />
        Search
      </Button>
    </form>
  );
}
