import { useState, useEffect } from "react";
import { useListContent } from "@workspace/api-client-react";
import { Loader2, Search } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { statusClasses, formatDate } from "@/lib/format";
import { ContentDetailSheet } from "@/components/content/content-detail-sheet";

function useDebounceValue<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);
    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);
  return debouncedValue;
}

export default function Content() {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounceValue(search, 500);
  const [page, setPage] = useState(1);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  const { data, isLoading } = useListContent({
    search: debouncedSearch,
    page,
    pageSize: 50,
  });

  return (
    <div className="p-6 space-y-6 flex flex-col h-[calc(100vh-theme(spacing.16))]">
      <div className="flex justify-between items-center shrink-0">
        <h1 className="text-3xl font-bold tracking-tight">Content Library</h1>
      </div>

      <div className="flex items-center gap-4 shrink-0">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search content..."
            className="pl-8"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {/* Filters could go here */}
      </div>

      <div className="border rounded-md flex-1 overflow-auto bg-card">
        <Table>
          <TableHeader className="sticky top-0 bg-card z-10 shadow-sm">
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Indicator</TableHead>
              <TableHead>Source</TableHead>
              <TableHead>Discovery Date</TableHead>
              <TableHead>Trust</TableHead>
              <TableHead>Review Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center">
                  <Loader2 className="h-6 w-6 animate-spin text-primary mx-auto" />
                </TableCell>
              </TableRow>
            ) : data?.items?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                  No content found.
                </TableCell>
              </TableRow>
            ) : (
              data?.items.map((item, index) => (
                <TableRow 
                  key={item.id} 
                  className="cursor-pointer hover:bg-muted/50 transition-colors"
                  onClick={() => setSelectedItemId(item.id)}
                >
                  <TableCell className="font-medium truncate max-w-[300px]">{item.title}</TableCell>
                  <TableCell>{item.indicatorName || '-'}</TableCell>
                  <TableCell>
                    {item.sourceName}
                    {item.domain && <div className="text-xs text-muted-foreground">{item.domain}</div>}
                  </TableCell>
                  <TableCell>{formatDate(item.discoveryDate)}</TableCell>
                  <TableCell>
                    <Badge className={statusClasses(item.trustStatus)} variant="outline">
                      {item.trustStatus}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge className={statusClasses(item.reviewStatus)} variant="outline">
                      {item.reviewStatus}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <ContentDetailSheet 
        id={selectedItemId} 
        open={!!selectedItemId} 
        onOpenChange={(open) => !open && setSelectedItemId(null)} 
      />
    </div>
  );
}
