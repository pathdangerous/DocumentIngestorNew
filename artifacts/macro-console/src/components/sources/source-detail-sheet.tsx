import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { useGetSource, getGetSourceQueryKey } from "@workspace/api-client-react";
import { Loader2, Edit, Globe, Code2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatDate, statusClasses } from "@/lib/format";
import { usePermissions } from "@/lib/permissions";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Separator } from "@/components/ui/separator";

interface SourceDetailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sourceId: string;
  onEdit: () => void;
}

export function SourceDetailSheet({ open, onOpenChange, sourceId, onEdit }: SourceDetailSheetProps) {
  const { canManageEntities } = usePermissions();
  const { data: source, isLoading } = useGetSource(sourceId, {
    query: { enabled: open && !!sourceId, queryKey: getGetSourceQueryKey(sourceId) }
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-xl md:max-w-2xl overflow-hidden flex flex-col p-0">
        <SheetHeader className="px-6 py-4 border-b shrink-0 bg-muted/20">
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <SheetTitle className="flex items-center gap-2">
                <Globe className="h-5 w-5 text-primary" />
                {source?.name || "Loading..."}
              </SheetTitle>
              <SheetDescription className="font-mono text-xs">{source?.canonicalDomain}</SheetDescription>
            </div>
            {source && (
              <Badge className={statusClasses(source.isActive ? 'active' : 'inactive')} variant="outline">
                {source.isActive ? "Active" : "Inactive"}
              </Badge>
            )}
          </div>
          
          <div className="flex gap-2 pt-4">
            <Tooltip>
              <TooltipTrigger asChild>
                <span>
                  <Button variant="outline" size="sm" onClick={onEdit} disabled={!canManageEntities}>
                    <Edit className="h-4 w-4 mr-2" /> Edit
                  </Button>
                </span>
              </TooltipTrigger>
              {!canManageEntities && <TooltipContent>Requires analyst or admin role</TooltipContent>}
            </Tooltip>
          </div>
        </SheetHeader>

        <ScrollArea className="flex-1">
          {isLoading || !source ? (
            <div className="flex h-40 items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : (
            <div className="p-6 space-y-6">
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Properties</h3>
                <div className="grid grid-cols-2 gap-y-4 gap-x-6 text-sm">
                  <div>
                    <div className="text-muted-foreground mb-1">Source Type</div>
                    <div className="font-medium capitalize">{source.sourceType.replace('_', ' ')}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground mb-1">Trust Level</div>
                    <Badge variant="secondary" className="capitalize">{source.trustLevel}</Badge>
                  </div>
                  <div>
                    <div className="text-muted-foreground mb-1">Country</div>
                    <div className="font-medium">{source.country}</div>
                  </div>
                </div>
              </div>

              <Separator />

              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Taxonomy</h3>
                
                <div className="space-y-3">
                  <div>
                    <div className="text-sm text-muted-foreground mb-2">Supported Content Types</div>
                    <div className="flex flex-wrap gap-2">
                      {source.supportedContentTypes?.length ? source.supportedContentTypes.map((ct, i) => (
                        <Badge key={i} variant="outline" className="bg-muted/50">{ct}</Badge>
                      )) : <span className="text-sm text-muted-foreground italic">None specified</span>}
                    </div>
                  </div>
                  
                  <div>
                    <div className="text-sm text-muted-foreground mb-2">Aliases</div>
                    <div className="flex flex-wrap gap-2">
                      {source.aliases?.length ? source.aliases.map((a, i) => (
                        <Badge key={i} variant="outline" className="bg-muted/50">{a}</Badge>
                      )) : <span className="text-sm text-muted-foreground italic">None specified</span>}
                    </div>
                  </div>
                  
                  <div>
                    <div className="text-sm text-muted-foreground mb-2">Indicator Coverage</div>
                    <div className="flex flex-wrap gap-2">
                      {source.indicatorCoverage?.length ? source.indicatorCoverage.map((ind, i) => (
                        <Badge key={i} variant="outline" className="font-mono text-xs bg-muted/50">{ind}</Badge>
                      )) : <span className="text-sm text-muted-foreground italic">None specified</span>}
                    </div>
                  </div>
                </div>
              </div>

              <Separator />
              
              <div className="space-y-4 bg-muted/20 p-4 rounded-lg border border-border/50">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <Code2 className="h-4 w-4" /> API Integration
                </h3>
                <div className="grid grid-cols-2 gap-y-4 gap-x-6 text-sm">
                  <div>
                    <div className="text-muted-foreground mb-1">Available</div>
                    <div>{source.apiAvailable ? (
                      <Badge variant="outline" className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20">Yes</Badge>
                    ) : (
                      <Badge variant="outline" className="bg-muted">No</Badge>
                    )}</div>
                  </div>
                  {source.apiAvailable && (
                    <div>
                      <div className="text-muted-foreground mb-1">Base Identifier</div>
                      <div className="font-mono text-xs">{source.apiBaseIdentifier || <span className="text-muted-foreground italic">None</span>}</div>
                    </div>
                  )}
                </div>
              </div>

              <Separator />

              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Internal Notes</h3>
                <p className="text-sm leading-relaxed whitespace-pre-wrap">
                  {source.notes || <span className="text-muted-foreground italic">No notes provided.</span>}
                </p>
              </div>

              <Separator />

              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Metadata</h3>
                <div className="grid grid-cols-2 gap-y-4 gap-x-6 text-sm">
                  <div>
                    <div className="text-muted-foreground mb-1">Created</div>
                    <div className="font-medium">{formatDate(source.createdAt, "PPpp")}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground mb-1">Last Updated</div>
                    <div className="font-medium">{formatDate(source.updatedAt, "PPpp")}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground mb-1">ID</div>
                    <div className="font-mono text-xs text-muted-foreground">{source.id}</div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}