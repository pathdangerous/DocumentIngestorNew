import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { useGetIndicator, getGetIndicatorQueryKey } from "@workspace/api-client-react";
import { Loader2, Edit, Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatDate, statusClasses } from "@/lib/format";
import { usePermissions } from "@/lib/permissions";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Separator } from "@/components/ui/separator";

interface IndicatorDetailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  indicatorId: string;
  onEdit: () => void;
}

export function IndicatorDetailSheet({ open, onOpenChange, indicatorId, onEdit }: IndicatorDetailSheetProps) {
  const { canManageEntities } = usePermissions();
  const { data: indicator, isLoading } = useGetIndicator(indicatorId, {
    query: { enabled: open && !!indicatorId, queryKey: getGetIndicatorQueryKey(indicatorId) }
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-xl md:max-w-2xl overflow-hidden flex flex-col p-0">
        <SheetHeader className="px-6 py-4 border-b shrink-0 bg-muted/20">
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <SheetTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-primary" />
                {indicator?.name || "Loading..."}
              </SheetTitle>
              <SheetDescription className="font-mono text-xs">{indicator?.code}</SheetDescription>
            </div>
            {indicator && (
              <Badge className={statusClasses(indicator.isActive ? 'active' : 'inactive')} variant="outline">
                {indicator.isActive ? "Active" : "Inactive"}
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
          {isLoading || !indicator ? (
            <div className="flex h-40 items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : (
            <div className="p-6 space-y-6">
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Properties</h3>
                <div className="grid grid-cols-2 gap-y-4 gap-x-6 text-sm">
                  <div>
                    <div className="text-muted-foreground mb-1">Category</div>
                    <div className="font-medium capitalize">{indicator.category}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground mb-1">Geography</div>
                    <div className="font-medium">{indicator.geography}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground mb-1">Frequency</div>
                    <div className="font-medium capitalize">{indicator.frequency}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground mb-1">Unit</div>
                    <div className="font-medium">{indicator.unit}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground mb-1">Release Type</div>
                    <div className="font-medium capitalize">{indicator.releaseType}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground mb-1">Official Source</div>
                    <div className="font-medium">{indicator.officialSource}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground mb-1">Default Recency</div>
                    <div className="font-medium">{indicator.defaultRecencyDays} days</div>
                  </div>
                </div>
              </div>

              <Separator />

              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Description</h3>
                <p className="text-sm leading-relaxed whitespace-pre-wrap">
                  {indicator.description || <span className="text-muted-foreground italic">No description provided.</span>}
                </p>
              </div>

              <Separator />

              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Metadata</h3>
                <div className="grid grid-cols-2 gap-y-4 gap-x-6 text-sm">
                  <div>
                    <div className="text-muted-foreground mb-1">Created</div>
                    <div className="font-medium">{formatDate(indicator.createdAt, "PPpp")}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground mb-1">Last Updated</div>
                    <div className="font-medium">{formatDate(indicator.updatedAt, "PPpp")}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground mb-1">ID</div>
                    <div className="font-mono text-xs text-muted-foreground">{indicator.id}</div>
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