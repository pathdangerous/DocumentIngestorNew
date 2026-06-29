import { useState, useEffect } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

interface PublishedFiltersProps {
  search: string;
  includeSuperseded: boolean;
  onSearchChange: (search: string) => void;
  onIncludeSupersededChange: (include: boolean) => void;
}

export function PublishedFilters({
  search,
  includeSuperseded,
  onSearchChange,
  onIncludeSupersededChange
}: PublishedFiltersProps) {
  const [localSearch, setLocalSearch] = useState(search);

  useEffect(() => {
    const timer = setTimeout(() => onSearchChange(localSearch), 300);
    return () => clearTimeout(timer);
  }, [localSearch, onSearchChange]);

  return (
    <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
      <div className="relative w-full sm:w-[300px]">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search indicator, source, institution..."
          className="pl-9"
          value={localSearch}
          onChange={(e) => setLocalSearch(e.target.value)}
        />
      </div>
      
      <div className="flex items-center space-x-2 border rounded-md px-3 py-2 bg-card">
        <Switch 
          id="include-superseded" 
          checked={includeSuperseded}
          onCheckedChange={onIncludeSupersededChange}
        />
        <Label htmlFor="include-superseded" className="text-sm font-medium cursor-pointer">
          Include superseded records
        </Label>
      </div>
    </div>
  );
}
