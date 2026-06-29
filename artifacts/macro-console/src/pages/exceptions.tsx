import { useState } from "react";
import { useListExceptions } from "@workspace/api-client-react";
import { formatDateTime, statusClasses, titleCase } from "@/lib/format";
import { ExceptionFilters } from "@/components/exceptions/exception-filters";
import { ExceptionDetailSheet } from "@/components/exceptions/exception-detail-sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ChevronLeft, ChevronRight, AlertTriangle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function Exceptions() {
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [status, setStatus] = useState("all");
  const [category, setCategory] = useState("all");
  const [severity, setSeverity] = useState("all");
  
  const [selectedExceptionId, setSelectedExceptionId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const { data, isLoading } = useListExceptions({
    page,
    pageSize,
    status: status === "all" ? undefined : status,
    category: category === "all" ? undefined : category,
    severity: severity === "all" ? undefined : severity,
  });

  const totalPages = data ? Math.ceil(data.total / pageSize) : 1;

  const handleRowClick = (id: string) => {
    setSelectedExceptionId(id);
    setSheetOpen(true);
  };

  return (
    <div className="p-6 max-w-[1600px] mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Exceptions</h1>
          <p className="text-muted-foreground mt-1">Manage pipeline failures and validation warnings.</p>
        </div>
      </div>

      <ExceptionFilters 
        status={status}
        category={category}
        severity={severity}
        onStatusChange={(v) => { setStatus(v); setPage(1); }}
        onCategoryChange={(v) => { setCategory(v); setPage(1); }}
        onSeverityChange={(v) => { setSeverity(v); setPage(1); }}
      />

      <div className="border rounded-md bg-card overflow-hidden">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead className="w-[120px]">Exception ID</TableHead>
              <TableHead>Summary</TableHead>
              <TableHead className="w-[120px]">Severity</TableHead>
              <TableHead className="w-[120px]">Status</TableHead>
              <TableHead className="w-[150px]">Assignee</TableHead>
              <TableHead className="w-[150px] text-right">Created</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <AnimatePresence mode="popLayout">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={`skeleton-${i}`}>
                    <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-full max-w-[300px]" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-16 rounded-full" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-16 rounded-full" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                    <TableCell className="text-right"><Skeleton className="h-4 w-24 ml-auto" /></TableCell>
                  </TableRow>
                ))
              ) : data?.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-48 text-center">
                    <div className="flex flex-col items-center justify-center text-muted-foreground">
                      <AlertTriangle className="h-8 w-8 mb-2 opacity-50" />
                      <p>No exceptions found.</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                data?.items.map((exception, i) => (
                  <motion.tr
                    key={exception.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ delay: i * 0.03 }}
                    className="group hover:bg-muted/50 cursor-pointer transition-colors border-b"
                    onClick={() => handleRowClick(exception.id)}
                  >
                    <TableCell className="font-mono text-xs text-muted-foreground">{exception.exceptionNumber}</TableCell>
                    <TableCell>
                      <div className="font-medium text-sm line-clamp-1">{exception.summary}</div>
                      {(exception.indicatorName || exception.sourceName) && (
                        <div className="text-xs text-muted-foreground mt-1 line-clamp-1">
                          {exception.indicatorName} {exception.indicatorName && exception.sourceName && '•'} {exception.sourceName}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge className={statusClasses(exception.severity)}>{titleCase(exception.severity)}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge className={statusClasses(exception.status)}>{titleCase(exception.status)}</Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {exception.assignedTo || "—"}
                    </TableCell>
                    <TableCell className="text-right text-sm text-muted-foreground whitespace-nowrap">
                      {formatDateTime(exception.createdAt)}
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
            Showing <span className="font-medium">{(page - 1) * pageSize + 1}</span> to <span className="font-medium">{Math.min(page * pageSize, data.total)}</span> of <span className="font-medium">{data.total}</span> exceptions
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

      <ExceptionDetailSheet 
        exceptionId={selectedExceptionId} 
        open={sheetOpen} 
        onOpenChange={setSheetOpen} 
      />
    </div>
  );
}
