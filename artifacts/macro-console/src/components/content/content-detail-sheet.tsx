import { useToast } from "@/hooks/use-toast";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { useGetContentItem, useDownloadContentItem, useExtractContentItem, useMarkContentIrrelevant, useSendContentToReview, getListContentQueryKey, getGetContentItemQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { usePermissions, ROLE_DENIED_MESSAGE } from "@/lib/permissions";
import { Loader2, ExternalLink, Download, FileText, XCircle, Send, Table } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatBytes, formatDateTime, formatConfidence, statusClasses } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { TableHeader, TableRow, TableHead, TableBody, TableCell } from "../ui/table";

interface ContentDetailSheetProps {
  id: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ContentDetailSheet({ id, open, onOpenChange }: ContentDetailSheetProps) {
  const { data: item, isLoading } = useGetContentItem(id!, { query: { enabled: !!id, queryKey: getGetContentItemQueryKey(id!) } });
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { canActOnContent } = usePermissions();

  // Determine what actions are available based on orval hooks
  // Assuming the generated api provides these mutations
  const mDownload = useDownloadContentItem();
  const mExtract = useExtractContentItem();
  const mMarkIrrelevant = useMarkContentIrrelevant();
  const mSendToReview = useSendContentToReview();

  const handleAction = (mutation: any, actionName: string) => {
    if (!id) return;
    mutation.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Success", description: `${actionName} initiated successfully.` });
        queryClient.invalidateQueries({ queryKey: getListContentQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetContentItemQueryKey(id) });
      },
      onError: (err: any) => {
        toast({ title: "Error", description: err.message || `Failed to ${actionName.toLowerCase()}`, variant: "destructive" });
      }
    });
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-2xl w-full flex flex-col p-0">
        {isLoading || !item ? (
          <div className="flex h-full items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <>
            <div className="p-6 pb-4 border-b">
              <SheetHeader>
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <SheetTitle className="text-xl">{item.title}</SheetTitle>
                    <SheetDescription>
                      {item.sourceName} • {item.itemType}
                    </SheetDescription>
                  </div>
                  <div className="flex gap-2">
                    {item.canonicalUrl && (
                      <Button variant="outline" size="icon" asChild>
                        <a href={item.canonicalUrl} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      </Button>
                    )}
                  </div>
                </div>
              </SheetHeader>
              <div className="mt-4 flex gap-2 flex-wrap">
                <Badge className={statusClasses(item.trustStatus)} variant="outline">Trust: {item.trustStatus}</Badge>
                <Badge className={statusClasses(item.downloadStatus)} variant="outline">Download: {item.downloadStatus}</Badge>
                <Badge className={statusClasses(item.extractionStatus)} variant="outline">Extraction: {item.extractionStatus}</Badge>
                <Badge className={statusClasses(item.reviewStatus)} variant="outline">Review: {item.reviewStatus}</Badge>
              </div>
            </div>

            <ScrollArea className="flex-1 p-6">
              <div className="space-y-8">
                {/* Actions */}
                <div className="flex gap-3 flex-wrap">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span>
                        <Button 
                          variant="secondary" 
                          size="sm" 
                          disabled={!canActOnContent || item.downloadStatus === 'downloaded' || mDownload.isPending}
                          onClick={() => handleAction(mDownload, "Download")}
                        >
                          <Download className="mr-2 h-4 w-4" />
                          Download
                        </Button>
                      </span>
                    </TooltipTrigger>
                    {!canActOnContent && <TooltipContent>{ROLE_DENIED_MESSAGE.canActOnContent}</TooltipContent>}
                  </Tooltip>

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span>
                        <Button 
                          variant="secondary" 
                          size="sm" 
                          disabled={!canActOnContent || item.extractionStatus === 'extracted' || mExtract.isPending}
                          onClick={() => handleAction(mExtract, "Extract")}
                        >
                          <FileText className="mr-2 h-4 w-4" />
                          Extract
                        </Button>
                      </span>
                    </TooltipTrigger>
                    {!canActOnContent && <TooltipContent>{ROLE_DENIED_MESSAGE.canActOnContent}</TooltipContent>}
                  </Tooltip>

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span>
                        <Button 
                          variant="secondary" 
                          size="sm" 
                          disabled={!canActOnContent || item.reviewStatus === 'in_review' || mSendToReview.isPending}
                          onClick={() => handleAction(mSendToReview, "Send to Review")}
                        >
                          <Send className="mr-2 h-4 w-4" />
                          Send to Review
                        </Button>
                      </span>
                    </TooltipTrigger>
                    {!canActOnContent && <TooltipContent>{ROLE_DENIED_MESSAGE.canActOnContent}</TooltipContent>}
                  </Tooltip>

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span>
                        <Button 
                          variant="destructive" 
                          size="sm" 
                          disabled={!canActOnContent || item.reviewStatus === 'irrelevant' || mMarkIrrelevant.isPending}
                          onClick={() => handleAction(mMarkIrrelevant, "Mark Irrelevant")}
                        >
                          <XCircle className="mr-2 h-4 w-4" />
                          Mark Irrelevant
                        </Button>
                      </span>
                    </TooltipTrigger>
                    {!canActOnContent && <TooltipContent>{ROLE_DENIED_MESSAGE.canActOnContent}</TooltipContent>}
                  </Tooltip>
                </div>

                <Separator />

                {/* URL Resolution Chain */}
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold tracking-tight text-muted-foreground uppercase">URL Resolution</h3>
                  <div className="grid grid-cols-[100px_1fr] gap-2 text-sm">
                    <span className="text-muted-foreground">Original:</span>
                    <span className="break-all">{item.originalUrl || '—'}</span>
                    <span className="text-muted-foreground">Resolved:</span>
                    <span className="break-all">{item.resolvedUrl || '—'}</span>
                    <span className="text-muted-foreground">Canonical:</span>
                    <span className="break-all">{item.canonicalUrl || '—'}</span>
                    <span className="text-muted-foreground">Method:</span>
                    <span>{item.resolutionMethod || '—'}</span>
                  </div>
                </div>

                <Separator />

                {/* Download Metadata */}
                {item.download && (
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold tracking-tight text-muted-foreground uppercase">Download Info</h3>
                    <div className="grid grid-cols-[100px_1fr] gap-2 text-sm">
                      <span className="text-muted-foreground">File Name:</span>
                      <span>{item.download.fileName || '—'}</span>
                      <span className="text-muted-foreground">MIME Type:</span>
                      <span>{item.download.mimeType || '—'}</span>
                      <span className="text-muted-foreground">Size:</span>
                      <span>{formatBytes(item.download.sizeBytes)}</span>
                      <span className="text-muted-foreground">Checksum:</span>
                      <span className="font-mono text-xs">{item.download.checksum || '—'}</span>
                      <span className="text-muted-foreground">Downloaded:</span>
                      <span>{formatDateTime(item.download.downloadedAt)}</span>
                    </div>
                  </div>
                )}

                {/* Extracted Fields */}
                {item.extraction && item.extraction.fields && item.extraction.fields.length > 0 && (
                  <>
                    <Separator />
                    <div className="space-y-3">
                      <h3 className="text-sm font-semibold tracking-tight text-muted-foreground uppercase">Extracted Fields</h3>
                      <div className="border rounded-md overflow-hidden">
                        <Table>
                          <TableHeader className="bg-muted/50">
                            <TableRow>
                              <TableHead className="w-1/3">Field</TableHead>
                              <TableHead>Value</TableHead>
                              <TableHead className="w-24 text-right">Confidence</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {item.extraction.fields.map((f, i) => (
                              <TableRow key={i}>
                                <TableCell className="font-medium text-xs">{f.name}</TableCell>
                                <TableCell className="text-sm">{f.value || '—'}</TableCell>
                                <TableCell className="text-right text-xs">
                                  {formatConfidence(f.confidence)}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  </>
                )}

                {/* Lineage */}
                {item.lineage && item.lineage.length > 0 && (
                  <>
                    <Separator />
                    <div className="space-y-3">
                      <h3 className="text-sm font-semibold tracking-tight text-muted-foreground uppercase">Lineage</h3>
                      <div className="space-y-4 relative before:absolute before:inset-0 before:ml-2 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-border before:to-transparent">
                        {item.lineage.map((step, i) => (
                          <div key={i} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                            <div className="flex items-center justify-center w-5 h-5 rounded-full border-2 border-primary bg-background shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 z-10 ml-0 mr-4 md:mx-auto"></div>
                            <div className="w-[calc(100%-3rem)] md:w-[calc(50%-1.5rem)] bg-card p-3 rounded border shadow-sm">
                              <div className="flex items-center justify-between mb-1">
                                <span className="font-semibold text-sm">{step.stage}</span>
                                <Badge variant="outline" className={statusClasses(step.status)}>{step.status}</Badge>
                              </div>
                              <p className="text-xs text-muted-foreground">{step.label}</p>
                              {step.detail && <p className="text-xs mt-1">{step.detail}</p>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}

              </div>
            </ScrollArea>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
