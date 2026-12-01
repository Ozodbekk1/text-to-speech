'use client';

import * as React from 'react';
import { Globe2, Search } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface VoiceFilterBarProps {
  search: string;
  onSearchChange: (q: string) => void;
  gender: string;
  onGenderChange: (g: string) => void;
  language: string;
  onLanguageChange: (l: string) => void;
  uniqueLanguages: string[];
  totalCount: number;
  shownCount: number;
}

export function VoiceFilterBar({
  search,
  onSearchChange,
  gender,
  onGenderChange,
  language,
  onLanguageChange,
  uniqueLanguages,
  totalCount,
  shownCount,
}: VoiceFilterBarProps) {
  return (
    <Card>
      <CardContent className="space-y-3 pt-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search voice name, ID, or accent..."
              className="pl-9"
              aria-label="Search voices"
            />
          </div>

          <Tabs value={gender} onValueChange={onGenderChange}>
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="female">Female</TabsTrigger>
              <TabsTrigger value="male">Male</TabsTrigger>
            </TabsList>
          </Tabs>

          <Select
            value={language}
            onValueChange={(v) => {
              if (v) onLanguageChange(v);
            }}
          >
            <SelectTrigger className="w-full sm:w-44" aria-label="Filter by language">
              <Globe2 className="size-3.5 text-muted-foreground" />
              <SelectValue placeholder="All languages" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All languages</SelectItem>
              {uniqueLanguages.map((code) => (
                <SelectItem key={code} value={code} className="uppercase">
                  {code}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <p className="text-xs text-muted-foreground">
          Showing {shownCount} of {totalCount} preset voices
        </p>
      </CardContent>
    </Card>
  );
}
