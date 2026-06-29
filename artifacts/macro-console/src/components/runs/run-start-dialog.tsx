import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useStartIngestionRun, useListIndicators, useListQueries, getListIngestionRunsQueryKey, IngestionRunInputScope } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Play } from "lucide-react";
import { Switch } from "@/components/ui/switch";

interface RunStartDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RunStartDialog({ open, onOpenChange }: RunStartDialogProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const startRun = useStartIngestionRun();

  const { data: indicators } = useListIndicators({ pageSize: 100 });
  const { data: queries } = useListQueries({ pageSize: 100 });

  const [scope, setScope] = useState<IngestionRunInputScope>("all");
  const [indicatorId, setIndicatorId] = useState<string>("");
  const [queryId, setQueryId] = useState<string>("");
  const [enableFallback, setEnableFallback] = useState(true);

  const handleStart = () => {
    if (scope === "indicator" && !indicatorId) {
      toast({ title: "Error", description: "Please select an indicator.", variant: "destructive" });
      return;
    }
    if (scope === "query" && !queryId) {
      toast({ title: "Error", description: "Please select a query.", variant: "destructive" });
      return;
    }

    const payload = {
      scope,
      indicatorId: scope === "indicator" ? indicatorId : undefined,
      queryId: scope === "query" ? queryId : undefined,
      enableFallback
    };

    startRun.mutate({ data: payload }, {
      onSuccess: () => {
        toast({ title: "Run Started", description: "Ingestion pipeline triggered." });
        queryClient.invalidateQueries({ queryKey: getListIngestionRunsQueryKey() });
        onOpenChange(false);
      },
      onError: () => {
        toast({ title: "Error", description: "Failed to start run.", variant: "destructive" });
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Start Ingestion Run</DialogTitle>
          <DialogDescription>Trigger the data ingestion pipeline manually.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Scope</Label>
            <Select value={scope} onValueChange={(v: IngestionRunInputScope) => setScope(v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Active Queries</SelectItem>
                <SelectItem value="indicator">Specific Indicator</SelectItem>
                <SelectItem value="query">Specific Query</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {scope === "indicator" && (
            <div className="space-y-2">
              <Label>Indicator</Label>
              <Select value={indicatorId} onValueChange={setIndicatorId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select indicator..." />
                </SelectTrigger>
                <SelectContent>
                  {indicators?.items.map(ind => (
                    <SelectItem key={ind.id} value={ind.id}>{ind.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {scope === "query" && (
            <div className="space-y-2">
              <Label>Query</Label>
              <Select value={queryId} onValueChange={setQueryId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select query..." />
                </SelectTrigger>
                <SelectContent>
                  {queries?.items.map(q => (
                    <SelectItem key={q.id} value={q.id}>{q.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="flex items-center space-x-2 pt-2">
            <Switch id="fallback" checked={enableFallback} onCheckedChange={setEnableFallback} />
            <Label htmlFor="fallback">Enable Fallback Channels (e.g. SERP if RSS fails)</Label>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleStart} disabled={startRun.isPending}>
            {startRun.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Play className="h-4 w-4 mr-2" />}
            Start Pipeline
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
