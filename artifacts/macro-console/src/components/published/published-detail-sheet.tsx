import { formatDateTime, statusClasses } from "@/lib/format";
import {
  useGetPublishedRecord,
  useGetPublishedRecordVersions,
  getGetPublishedRecordQueryKey,
  getGetPublishedRecordVersionsQueryKey
} from "@workspace/api-client-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Loader2, GitCommit, CheckCircle2, Circle } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";

interface PublishedDetailSheetProps {
  recordId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PublishedDetailSheet({ recordId, open, onOpenChange }: PublishedDetailSheetProps) {
  const { data: record, isLoading: loadingRecord } = useGetPublishedRecord(recordId as string, {
    query: {
      enabled: !!recordId,
      queryKey: getGetPublishedRecordQueryKey(recordId as string)
    }
  });

  const { data: versionsData, isLoading: loadingVersions } = useGetPublishedRecordVersions(recordId as string, {
    query: {
      enabled: !!recordId,
      queryKey: getGetPublishedRecordVersionsQueryKey(recordId as string)
    }
  });

  if (!recordId) return null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-xl md:max-w-2xl overflow-hidden flex flex-col p-0">
        {loadingRecord || !record ? (
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <>
            <SheetHeader className="p-6 pb-4 border-b">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Badge variant={record.superseded ? "secondary" : "default"} className="font-mono text-xs">
                      v{record.version} {record.superseded ? "(Superseded)" : "(Current)"}
                    </Badge>
                    <Badge variant="outline">{record.kind}</Badge>
                    {record.isDemo && <Badge variant="secondary">Demo Data</Badge>}
                  </div>
                  <SheetTitle className="text-2xl leading-tight">
                    {record.value !== null ? record.value : "—"} <span className="text-muted-foreground text-lg font-normal">{record.unit}</span>
                  </SheetTitle>
                  <SheetDescription className="mt-2 flex flex-col gap-1">
                    <span className="font-medium text-foreground">{record.indicatorName}</span>
                    <span>Target: {record.targetPeriod || "—"} • Published {formatDateTime(record.publishedAt)}</span>
                  </SheetDescription>
                </div>
              </div>
            </SheetHeader>

            <ScrollArea className="flex-1">
              <div className="p-6 space-y-8">
                
                {/* Metadata */}
                <div>
                  <h4 className="text-sm font-medium mb-3 text-muted-foreground">Metadata</h4>
                  <div className="grid grid-cols-2 gap-y-4 gap-x-6 text-sm border rounded-md p-4 bg-muted/20">
                    <div>
                      <span className="text-muted-foreground block mb-1 text-xs uppercase tracking-wider">Institution</span>
                      <span className="font-medium">{record.institution || "—"}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block mb-1 text-xs uppercase tracking-wider">Source</span>
                      <span className="font-medium">{record.sourceName || "—"}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block mb-1 text-xs uppercase tracking-wider">Publication Date</span>
                      <span>{record.publicationDate ? record.publicationDate : "—"}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block mb-1 text-xs uppercase tracking-wider">Published By</span>
                      <span>{record.publishedBy}</span>
                    </div>
                    {record.contentId && (
                      <div className="col-span-2">
                        <span className="text-muted-foreground block mb-1 text-xs uppercase tracking-wider">Content ID</span>
                        <span className="font-mono text-xs break-all">{record.contentId}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Lineage */}
                {record.lineage && record.lineage.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium mb-4 text-muted-foreground">Pipeline Lineage</h4>
                    <div className="border rounded-md p-4 bg-card">
                      <div className="relative pl-6 space-y-6 before:absolute before:inset-y-0 before:left-[11px] before:w-px before:bg-border">
                        {record.lineage.map((step, idx) => (
                          <div key={idx} className="relative">
                            <div className="absolute -left-6 top-0.5 bg-background">
                              {step.status === 'success' ? (
                                <CheckCircle2 className="h-5 w-5 text-emerald-500 bg-background" />
                              ) : (
                                <Circle className="h-5 w-5 text-muted-foreground bg-background" />
                              )}
                            </div>
                            <div>
                              <div className="flex items-center justify-between">
                                <span className="font-medium text-sm">{step.label}</span>
                                <Badge variant="outline" className="text-[10px] uppercase tracking-wider">{step.stage}</Badge>
                              </div>
                              {step.detail && (
                                <p className="text-xs text-muted-foreground mt-1 font-mono bg-muted/50 p-1.5 rounded inline-block">
                                  {step.detail}
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Version History */}
                <div>
                  <h4 className="text-sm font-medium mb-4 text-muted-foreground">Version History</h4>
                  {loadingVersions ? (
                    <div className="flex justify-center p-4"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
                  ) : versionsData?.items && versionsData.items.length > 0 ? (
                    <div className="space-y-3">
                      {versionsData.items.map((v) => (
                        <div 
                          key={v.version} 
                          className={`flex items-start gap-4 p-3 rounded-md border ${v.version === record.version ? 'bg-primary/5 border-primary/20' : 'bg-muted/10'}`}
                        >
                          <div className="flex-none pt-0.5">
                            <Badge variant={v.version === record.version ? "default" : "outline"} className="font-mono">
                              v{v.version}
                            </Badge>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-baseline gap-2">
                              <span className="font-semibold">{v.value !== null ? v.value : "—"} <span className="text-muted-foreground font-normal">{v.unit}</span></span>
                              <span className="text-xs text-muted-foreground whitespace-nowrap">{formatDateTime(v.publishedAt)}</span>
                            </div>
                            <div className="text-xs text-muted-foreground mt-1">
                              by {v.publishedBy}
                            </div>
                            {v.note && (
                              <p className="text-xs mt-2 italic text-muted-foreground">"{v.note}"</p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground italic border rounded-md p-4 bg-muted/10">No version history available.</p>
                  )}
                </div>

              </div>
            </ScrollArea>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
