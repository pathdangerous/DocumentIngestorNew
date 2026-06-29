import { useState } from "react";
import { useListIngestionRuns, useCancelIngestionRun, useRetryIngestionRun, getListIngestionRunsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus, RotateCw, XCircle, Search, Filter } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { usePermissions, ROLE_DENIED_MESSAGE } from "@/lib/permissions";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { statusClasses, formatDateTime, formatDuration, formatNumber } from "@/lib/format";
import { RunStartDialog } from "@/components/runs/run-start-dialog";
import { RunDetailDialog } from "@/components/runs/run-detail-dialog";

export default function Runs() {
  const [status, setStatus] = useState<string>("");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [startOpen, setStartOpen] = useState(false);
  const [detailRunId, setDetailRunId] = useState<string | null>(null);

  const { data, isLoading } = useListIngestionRuns({
    status: status !== "all" && status ? status : undefined,
    page,
    pageSize,
  });

  const queryClient = useQueryClient();
  const { canRunIngestion } = usePermissions();
  const { toast } = useToast();

  const cancelRun = useCancelIngestionRun();
  const retryRun = useRetryIngestionRun();

  const handleCancel = (id: string) => {
    cancelRun.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Success", description: "Run cancelled." });
        queryClient.invalidateQueries({ queryKey: getListIngestionRunsQueryKey() });
      },
      onError: () => toast({ title: "Error", description: "Failed to cancel run.", variant: "destructive" })
    });
  };

  const handleRetry = (id: string) => {
    retryRun.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Success", description: "Run retried." });
        queryClient.invalidateQueries({ queryKey: getListIngestionRunsQueryKey() });
      },
      onError: () => toast({ title: "Error", description: "Failed to retry run.", variant: "destructive" })
    });
  };

  return (
    <div className="p-6 space-y-6 flex flex-col h-full">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold tracking-tight">Ingestion Runs</h1>
        <Tooltip>
          <TooltipTrigger asChild>
            <span>
              <Button onClick={() => setStartOpen(true)} disabled={!canRunIngestion}>
                <Plus className="mr-2 h-4 w-4" /> Start Run
              </Button>
            </span>
          </TooltipTrigger>
          {!canRunIngestion && (
            <TooltipContent>{ROLE_DENIED_MESSAGE.canRunIngestion}</TooltipContent>
          )}
        </Tooltip>
      </div>

      <div className="flex gap-4 items-center">
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="running">Running</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="failed">Failed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="border rounded-md flex-1 overflow-auto bg-card">
        {isLoading ? (
          <div className="flex h-full items-center justify-center p-8">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : !data?.items.length ? (
          <div className="flex h-full flex-col items-center justify-center p-8 text-center">
            <Filter className="h-10 w-10 text-muted-foreground mb-4 opacity-20" />
            <p className="text-lg font-medium">No runs found</p>
            <p className="text-sm text-muted-foreground mt-1">Start a new ingestion pipeline run.</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>ID</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Scope</TableHead>
                <TableHead>Started</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead className="text-right">Items</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((run) => (
                <TableRow key={run.id} className="cursor-pointer group" onClick={() => setDetailRunId(run.id)}>
                  <TableCell className="font-mono text-xs text-muted-foreground">{run.id.split('-')[0]}</TableCell>
                  <TableCell>
                    <Badge className={statusClasses(run.status)} variant="outline">
                      {run.status.toUpperCase()}
                    </Badge>
                  </TableCell>
                  <TableCell className="uppercase text-xs tracking-wider font-medium">{run.scope}</TableCell>
                  <TableCell className="text-sm">{formatDateTime(run.startedAt)}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{formatDuration(run.durationMs)}</TableCell>
                  <TableCell className="text-right font-mono text-sm">{formatNumber(run.itemsDownloaded)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      {run.status === 'running' && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span>
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="text-rose-500 hover:text-rose-400"
                                disabled={!canRunIngestion || cancelRun.isPending}
                                onClick={(e) => { e.stopPropagation(); handleCancel(run.id); }}
                              >
                                <XCircle className="h-4 w-4" />
                              </Button>
                            </span>
                          </TooltipTrigger>
                          <TooltipContent>{!canRunIngestion ? ROLE_DENIED_MESSAGE.canRunIngestion : "Cancel Run"}</TooltipContent>
                        </Tooltip>
                      )}
                      {(run.status === 'failed' || run.status === 'cancelled') && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span>
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="text-sky-500 hover:text-sky-400"
                                disabled={!canRunIngestion || retryRun.isPending}
                                onClick={(e) => { e.stopPropagation(); handleRetry(run.id); }}
                              >
                                <RotateCw className="h-4 w-4" />
                              </Button>
                            </span>
                          </TooltipTrigger>
                          <TooltipContent>{!canRunIngestion ? ROLE_DENIED_MESSAGE.canRunIngestion : "Retry Run"}</TooltipContent>
                        </Tooltip>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {startOpen && (
        <RunStartDialog open={startOpen} onOpenChange={setStartOpen} />
      )}
      
      {detailRunId && (
        <RunDetailDialog open={!!detailRunId} onOpenChange={(v) => !v && setDetailRunId(null)} runId={detailRunId} />
      )}
    </div>
  );
}
