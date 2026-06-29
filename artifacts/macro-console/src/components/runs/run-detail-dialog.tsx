import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useGetIngestionRun, useGetIngestionRunLogs, getGetIngestionRunQueryKey, getGetIngestionRunLogsQueryKey } from "@workspace/api-client-react";
import { Loader2, Activity, Database, FileText, CheckCircle2, AlertTriangle, XCircle, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { statusClasses, formatDateTime, formatDuration, formatNumber } from "@/lib/format";
import { Card, CardContent } from "@/components/ui/card";

interface RunDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  runId: string;
}

export function RunDetailDialog({ open, onOpenChange, runId }: RunDetailDialogProps) {
  const { data: run, isLoading } = useGetIngestionRun(runId, {
    query: { enabled: open, queryKey: getGetIngestionRunQueryKey(runId) }
  });
  
  const { data: logsData } = useGetIngestionRunLogs(runId, {
    query: { enabled: open, queryKey: getGetIngestionRunLogsQueryKey(runId), refetchInterval: run?.status === 'running' ? 3000 : false }
  });

  const StatTile = ({ label, value, icon: Icon }: { label: string, value: number | undefined | null, icon: any }) => (
    <Card className="bg-muted/30">
      <CardContent className="p-4 flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{label}</p>
          <p className="text-2xl font-bold mt-1 font-mono">{formatNumber(value || 0)}</p>
        </div>
        <Icon className="h-8 w-8 text-primary/20" />
      </CardContent>
    </Card>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl h-[85vh] flex flex-col p-0 gap-0">
        {isLoading || !run ? (
          <div className="flex h-full items-center justify-center p-8">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <>
            <DialogHeader className="px-6 py-4 border-b shrink-0 bg-card">
              <div className="flex justify-between items-start">
                <div>
                  <DialogTitle className="text-xl flex items-center gap-3">
                    Run {run.id.split('-')[0]}
                    <Badge className={statusClasses(run.status)} variant="outline">
                      {run.status.toUpperCase()}
                    </Badge>
                  </DialogTitle>
                  <DialogDescription className="mt-2">
                    Scope: <strong className="uppercase">{run.scope}</strong> • Started {formatDateTime(run.startedAt)} • Duration: {formatDuration(run.durationMs)}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <div className="flex flex-1 overflow-hidden">
              <div className="w-1/3 p-6 border-r bg-muted/10 overflow-y-auto space-y-6">
                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">Pipeline Metrics</h3>
                  <div className="grid gap-3">
                    <StatTile label="Queries Executed" value={run.queriesExecuted} icon={Search} />
                    <StatTile label="Articles Found" value={run.articlesDiscovered} icon={FileText} />
                    <StatTile label="Items Downloaded" value={run.itemsDownloaded} icon={Database} />
                    <StatTile label="Items Extracted" value={run.itemsExtracted} icon={Activity} />
                    <StatTile label="Exceptions" value={run.exceptionsCreated} icon={AlertTriangle} />
                  </div>
                </div>
                
                {run.errorSummary && (
                  <div className="bg-rose-500/10 border border-rose-500/20 rounded-md p-4">
                    <h4 className="text-sm font-semibold text-rose-500 flex items-center gap-2 mb-2">
                      <AlertTriangle className="h-4 w-4" /> Error Summary
                    </h4>
                    <p className="text-sm text-rose-400">{run.errorSummary}</p>
                  </div>
                )}
              </div>

              <div className="flex-1 flex flex-col bg-background">
                <div className="px-6 py-3 border-b bg-card text-sm font-semibold uppercase tracking-wider text-muted-foreground flex justify-between items-center shrink-0">
                  <span>Execution Logs</span>
                  {run.status === 'running' && (
                    <span className="flex items-center text-primary text-xs gap-2">
                      <Loader2 className="h-3 w-3 animate-spin" /> Live
                    </span>
                  )}
                </div>
                <ScrollArea className="flex-1 p-6">
                  <div className="space-y-4">
                    {logsData?.items.map((log) => {
                      const levelColor = 
                        log.level === 'error' || log.level === 'fatal' ? 'text-rose-500' :
                        log.level === 'warn' ? 'text-amber-500' :
                        log.level === 'info' ? 'text-sky-500' : 'text-muted-foreground';
                      
                      const Icon = 
                        log.level === 'error' ? XCircle :
                        log.level === 'warn' ? AlertTriangle :
                        log.level === 'info' ? CheckCircle2 : Activity;

                      return (
                        <div key={log.id} className="flex gap-4 text-sm font-mono border-b border-border/50 pb-4 last:border-0">
                          <div className="text-muted-foreground shrink-0 w-24">
                            {new Date(log.timestamp).toLocaleTimeString([], { hour12: false, hour: '2-digit', minute:'2-digit', second:'2-digit' })}
                          </div>
                          <Icon className={`h-4 w-4 shrink-0 mt-0.5 ${levelColor}`} />
                          <div>
                            <span className={levelColor}>{log.message}</span>
                            {log.detail && (
                              <div className="mt-1 text-xs text-muted-foreground bg-muted/30 p-2 rounded whitespace-pre-wrap break-all">
                                {log.detail}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    {!logsData?.items.length && (
                      <div className="text-center text-muted-foreground py-10">No logs available.</div>
                    )}
                  </div>
                </ScrollArea>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
