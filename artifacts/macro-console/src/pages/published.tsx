import { useState } from "react";
import { useListPublishedRecords } from "@workspace/api-client-react";
import { formatDateTime } from "@/lib/format";
import { PublishedFilters } from "@/components/published/published-filters";
import { PublishedDetailSheet } from "@/components/published/published-detail-sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ChevronLeft, ChevronRight, Database } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function Published() {
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [search, setSearch] = useState("");
  const [includeSuperseded, setIncludeSuperseded] = useState(false);
  
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const { data, isLoading } = useListPublishedRecords({
    page,
    pageSize,
    search: search || undefined,
    includeSuperseded
  });

  const totalPages = data ? Math.ceil(data.total / pageSize) : 1;

  const handleRowClick = (id: string) => {
    setSelectedRecordId(id);
    setSheetOpen(true);
  };

  return (
    <div className="p-6 max-w-[1600px] mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Published Data</h1>
          <p className="text-muted-foreground mt-1">Immutable record of all published indicator values.</p>
        </div>
      </div>

      <PublishedFilters 
        search={search}
        includeSuperseded={includeSuperseded}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        onIncludeSupersededChange={(v) => { setIncludeSuperseded(v); setPage(1); }}
      />

      <div className="border rounded-md bg-card overflow-hidden">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead>Indicator</TableHead>
              <TableHead className="w-[150px]">Value</TableHead>
              <TableHead className="w-[100px]">Version</TableHead>
              <TableHead className="w-[150px]">Target Period</TableHead>
              <TableHead className="w-[200px]">Published At</TableHead>
              <TableHead className="w-[120px]">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <AnimatePresence mode="popLayout">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={`skeleton-${i}`}>
                    <TableCell><Skeleton className="h-4 w-full max-w-[200px]" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-10 rounded-md" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-20 rounded-full" /></TableCell>
                  </TableRow>
                ))
              ) : data?.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-48 text-center">
                    <div className="flex flex-col items-center justify-center text-muted-foreground">
                      <Database className="h-8 w-8 mb-2 opacity-50" />
                      <p>No published records found.</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                data?.items.map((record, i) => (
                  <motion.tr
                    key={record.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ delay: i * 0.03 }}
                    className={`group hover:bg-muted/50 cursor-pointer transition-colors border-b ${record.superseded ? 'opacity-60 grayscale-[0.5]' : ''}`}
                    onClick={() => handleRowClick(record.id)}
                  >
                    <TableCell>
                      <div className="font-medium text-sm line-clamp-1">{record.indicatorName}</div>
                      {(record.institution || record.sourceName) && (
                        <div className="text-xs text-muted-foreground mt-1 line-clamp-1">
                          {record.institution} {record.institution && record.sourceName && '•'} {record.sourceName}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="font-medium">
                      {record.value !== null ? record.value : "—"} <span className="text-muted-foreground font-normal text-xs">{record.unit}</span>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono bg-transparent">v{record.version}</Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {record.targetPeriod || "—"}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                      {formatDateTime(record.publishedAt)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={record.superseded ? "secondary" : "default"}>
                        {record.superseded ? "Superseded" : "Current"}
                      </Badge>
                    </TableCell>
                  </motion.tr>
                ))
              )}
            </AnimatePresence>
          </TableBody>
        </Table>
      </div>

      {!isLoading && data && data.total > 0 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Showing <span className="font-medium">{(page - 1) * pageSize + 1}</span> to <span className="font-medium">{Math.min(page * pageSize, data.total)}</span> of <span className="font-medium">{data.total}</span> records
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      <PublishedDetailSheet 
        recordId={selectedRecordId} 
        open={sheetOpen} 
        onOpenChange={setSheetOpen} 
      />
    </div>
  );
}
