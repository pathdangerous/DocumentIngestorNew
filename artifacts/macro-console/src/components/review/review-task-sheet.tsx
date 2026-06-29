import { useEffect, useState, useRef } from "react";
import { useToast } from "@/hooks/use-toast";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { 
  useGetReviewTask, 
  useSaveReviewDraft, 
  useSubmitReviewDecision, 
  usePublishReviewTask,
  getGetReviewTaskQueryKey,
  getListReviewTasksQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { usePermissions, ROLE_DENIED_MESSAGE } from "@/lib/permissions";
import { Loader2, AlertTriangle, CheckCircle2, Save, Send, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatDateTime, statusClasses } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Checkbox } from "@/components/ui/checkbox";

interface ReviewTaskSheetProps {
  id: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ReviewTaskSheet({ id, open, onOpenChange }: ReviewTaskSheetProps) {
  const { data: task, isLoading } = useGetReviewTask(id!, { query: { enabled: !!id, queryKey: getGetReviewTaskQueryKey(id!) } });
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { canReview } = usePermissions();

  const mSave = useSaveReviewDraft();
  const mSubmit = useSubmitReviewDecision();
  const mPublish = usePublishReviewTask();

  const [localFields, setLocalFields] = useState<Record<string, string>>({});
  const [comment, setComment] = useState("");
  const [decision, setDecision] = useState<string>("");
  const [acknowledgeWarnings, setAcknowledgeWarnings] = useState(false);

  const initRef = useRef<string | null>(null);

  useEffect(() => {
    if (task && initRef.current !== task.id) {
      initRef.current = task.id;
      const initialFields: Record<string, string> = {};
      task.fields?.forEach(f => {
        initialFields[f.name] = f.value || "";
      });
      setLocalFields(initialFields);
      setComment("");
      setDecision("");
      setAcknowledgeWarnings(false);
    }
  }, [task]);

  const handleFieldChange = (name: string, value: string) => {
    setLocalFields(prev => ({ ...prev, [name]: value }));
  };

  const getFieldsArray = () => {
    return Object.entries(localFields).map(([name, value]) => ({ name, value }));
  };

  const handleSave = () => {
    if (!id) return;
    mSave.mutate({ id, data: { fields: getFieldsArray(), comment } }, {
      onSuccess: () => {
        toast({ title: "Draft Saved", description: "Review draft saved successfully." });
        queryClient.invalidateQueries({ queryKey: getGetReviewTaskQueryKey(id) });
      },
      onError: (err: any) => {
        toast({ title: "Error", description: err.message || "Failed to save draft.", variant: "destructive" });
      }
    });
  };

  const handleSubmit = () => {
    if (!id || !decision) return;
    mSubmit.mutate({ id, data: { decision: decision as any, comment, fields: getFieldsArray() } }, {
      onSuccess: () => {
        toast({ title: "Decision Submitted", description: `Decision '${decision}' recorded.` });
        queryClient.invalidateQueries({ queryKey: getGetReviewTaskQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getListReviewTasksQueryKey() });
        onOpenChange(false);
      },
      onError: (err: any) => {
        toast({ title: "Error", description: err.message || "Failed to submit decision.", variant: "destructive" });
      }
    });
  };

  const handlePublish = () => {
    if (!id) return;
    mPublish.mutate({ id, data: { comment, acknowledgeWarnings, fields: getFieldsArray() } }, {
      onSuccess: () => {
        toast({ title: "Published", description: "Record published successfully." });
        queryClient.invalidateQueries({ queryKey: getGetReviewTaskQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getListReviewTasksQueryKey() });
        onOpenChange(false);
      },
      onError: (err: any) => {
        toast({ title: "Error", description: err.message || "Failed to publish.", variant: "destructive" });
      }
    });
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-[800px] w-full flex flex-col p-0 bg-background border-l shadow-2xl">
        {isLoading || !task ? (
          <div className="flex h-full items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <>
            <div className="p-6 pb-4 border-b bg-card">
              <SheetHeader>
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <SheetTitle className="text-xl flex items-center gap-2">
                      {task.title}
                      <Badge variant="outline" className={statusClasses(task.status)}>{task.status}</Badge>
                    </SheetTitle>
                    <SheetDescription>
                      {task.indicatorName} • {task.sourceName}
                    </SheetDescription>
                  </div>
                </div>
              </SheetHeader>
            </div>

            <ScrollArea className="flex-1 p-6">
              <div className="grid md:grid-cols-2 gap-8">
                
                {/* Left Col: Fields & Editing */}
                <div className="space-y-6">
                  <div>
                    <h3 className="text-lg font-semibold tracking-tight mb-4">Extracted Data</h3>
                    <div className="space-y-4">
                      {task.fields?.map((field, i) => (
                        <div key={i} className="space-y-2">
                          <div className="flex justify-between items-center">
                            <Label className="text-sm font-medium">{field.name}</Label>
                            {field.confidence !== undefined && field.confidence !== null && (
                              <span className="text-xs text-muted-foreground flex items-center gap-1">
                                {field.confidence < 0.8 ? <AlertTriangle className="h-3 w-3 text-amber-500" /> : <CheckCircle2 className="h-3 w-3 text-emerald-500" />}
                                {(field.confidence * 100).toFixed(0)}%
                              </span>
                            )}
                          </div>
                          <Input 
                            value={localFields[field.name] || ''} 
                            onChange={(e) => handleFieldChange(field.name, e.target.value)}
                            readOnly={!canReview}
                            className="bg-card border-border focus-visible:ring-1 focus-visible:ring-ring"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {canReview && (
                    <div className="space-y-4 bg-muted/30 p-4 rounded-lg border border-border">
                      <h3 className="text-sm font-medium">Review Action</h3>
                      
                      <div className="space-y-3">
                        <Label>Comment</Label>
                        <Textarea 
                          placeholder="Add review notes..." 
                          value={comment}
                          onChange={(e) => setComment(e.target.value)}
                          className="min-h-[80px] bg-background"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-2">
                        <Button 
                          variant="secondary" 
                          onClick={handleSave}
                          disabled={mSave.isPending}
                        >
                          {mSave.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                          Save Draft
                        </Button>
                        
                        <div className="flex flex-col gap-2">
                          <Select value={decision} onValueChange={setDecision}>
                            <SelectTrigger className="bg-background">
                              <SelectValue placeholder="Decision..." />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="approve">Approve</SelectItem>
                              <SelectItem value="request_correction">Request Correction</SelectItem>
                              <SelectItem value="return_to_analyst">Return to Analyst</SelectItem>
                              <SelectItem value="reject">Reject</SelectItem>
                              <SelectItem value="mark_irrelevant">Mark Irrelevant</SelectItem>
                            </SelectContent>
                          </Select>
                          <Button 
                            onClick={handleSubmit}
                            disabled={!decision || mSubmit.isPending}
                            className="w-full"
                          >
                            {mSubmit.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                            Submit
                          </Button>
                        </div>
                      </div>

                      <Separator className="my-4" />

                      <div className="space-y-3">
                        <h4 className="text-sm font-medium text-emerald-500">Direct Publish</h4>
                        {!!task?.warningsCount && task.warningsCount > 0 && (
                          <div className="flex items-center space-x-2 bg-amber-500/10 text-amber-500 p-2 rounded border border-amber-500/20 text-xs">
                            <Checkbox 
                              id="ack_warnings" 
                              checked={acknowledgeWarnings} 
                              onCheckedChange={(c) => setAcknowledgeWarnings(!!c)} 
                              className="border-amber-500/50 data-[state=checked]:bg-amber-500 data-[state=checked]:text-amber-950"
                            />
                            <Label htmlFor="ack_warnings" className="font-medium cursor-pointer">
                              Acknowledge {task.warningsCount} warnings before publishing
                            </Label>
                          </div>
                        )}
                        <Button 
                          variant="default"
                          className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
                          onClick={handlePublish}
                          disabled={mPublish.isPending || (!!task?.warningsCount && task.warningsCount > 0 && !acknowledgeWarnings)}
                        >
                          {mPublish.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                          Publish Record
                        </Button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Right Col: Source Content & History */}
                <div className="space-y-6">
                  {task.content?.extraction?.text && (
                    <div className="space-y-3">
                      <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Source Context</h3>
                      <ScrollArea className="h-[300px] bg-muted/20 p-4 rounded-md border text-sm font-mono whitespace-pre-wrap text-muted-foreground">
                        {task.content.extraction.text}
                      </ScrollArea>
                    </div>
                  )}

                  {task.history && task.history.length > 0 && (
                    <div className="space-y-3">
                      <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Timeline</h3>
                      <div className="space-y-4 pl-2 border-l-2 border-border ml-2">
                        {task.history.map((entry, idx) => (
                          <div key={idx} className="relative pl-4">
                            <div className="absolute -left-[21px] top-1 h-2 w-2 rounded-full bg-primary ring-4 ring-background" />
                            <div className="text-sm">
                              <span className="font-semibold text-foreground">{entry.reviewer}</span>{" "}
                              <span className="text-muted-foreground">{entry.action.replace(/_/g, ' ')}</span>
                            </div>
                            <div className="text-xs text-muted-foreground">{formatDateTime(entry.timestamp)}</div>
                            {entry.comments && (
                              <div className="mt-1 text-sm bg-muted/50 p-2 rounded italic text-muted-foreground border-l-2 border-primary/50">
                                "{entry.comments}"
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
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
