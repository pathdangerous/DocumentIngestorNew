import { useState } from "react";
import { formatDateTime, statusClasses, titleCase } from "@/lib/format";
import { usePermissions, ROLE_DENIED_MESSAGE } from "@/lib/permissions";
import { useToast } from "@/hooks/use-toast";
import {
  useGetException,
  useCommentException,
  useTransitionException,
  useAssignException,
  getGetExceptionQueryKey,
  getListExceptionsQueryKey,
  ExceptionTransitionInputAction
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Loader2, UserPlus, PlayCircle, CheckCircle, Ban, RefreshCw, Search } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";

interface ExceptionDetailSheetProps {
  exceptionId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ExceptionDetailSheet({ exceptionId, open, onOpenChange }: ExceptionDetailSheetProps) {
  const { canManageExceptions, user } = usePermissions();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [commentText, setCommentText] = useState("");
  const [assigneeEmail, setAssigneeEmail] = useState("");
  const [transitionNote, setTransitionNote] = useState("");

  const { data: exception, isLoading } = useGetException(exceptionId as string, {
    query: {
      enabled: !!exceptionId,
      queryKey: getGetExceptionQueryKey(exceptionId as string)
    }
  });

  const commentMutation = useCommentException();
  const transitionMutation = useTransitionException();
  const assignMutation = useAssignException();

  const handleComment = () => {
    if (!exceptionId || !commentText.trim()) return;
    commentMutation.mutate({ id: exceptionId, data: { body: commentText } }, {
      onSuccess: () => {
        setCommentText("");
        queryClient.invalidateQueries({ queryKey: getGetExceptionQueryKey(exceptionId) });
        toast({ title: "Comment added" });
      },
      onError: (err: any) => toast({ title: "Failed to add comment", description: err.message, variant: "destructive" })
    });
  };

  const handleTransition = (action: ExceptionTransitionInputAction) => {
    if (!exceptionId) return;
    transitionMutation.mutate({ id: exceptionId, data: { action, note: transitionNote || undefined } }, {
      onSuccess: () => {
        setTransitionNote("");
        queryClient.invalidateQueries({ queryKey: getGetExceptionQueryKey(exceptionId) });
        queryClient.invalidateQueries({ queryKey: getListExceptionsQueryKey() });
        toast({ title: `Exception ${action}d` });
      },
      onError: (err: any) => toast({ title: `Failed to ${action}`, description: err.message, variant: "destructive" })
    });
  };

  const handleAssign = (assignee: string) => {
    if (!exceptionId) return;
    assignMutation.mutate({ id: exceptionId, data: { assignee } }, {
      onSuccess: () => {
        setAssigneeEmail("");
        queryClient.invalidateQueries({ queryKey: getGetExceptionQueryKey(exceptionId) });
        queryClient.invalidateQueries({ queryKey: getListExceptionsQueryKey() });
        toast({ title: "Assigned successfully" });
      },
      onError: (err: any) => toast({ title: "Failed to assign", description: err.message, variant: "destructive" })
    });
  };

  if (!exceptionId) return null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-xl md:max-w-2xl overflow-hidden flex flex-col p-0">
        {isLoading || !exception ? (
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <>
            <SheetHeader className="p-6 pb-4 border-b">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Badge variant="outline" className="font-mono text-xs">{exception.exceptionNumber}</Badge>
                    <Badge className={statusClasses(exception.severity)}>{titleCase(exception.severity)}</Badge>
                    <Badge className={statusClasses(exception.status)}>{titleCase(exception.status)}</Badge>
                  </div>
                  <SheetTitle className="text-xl leading-tight">{exception.summary}</SheetTitle>
                  <SheetDescription className="mt-1">
                    Created {formatDateTime(exception.createdAt)}
                    {exception.indicatorName && ` • ${exception.indicatorName}`}
                    {exception.sourceName && ` • ${exception.sourceName}`}
                  </SheetDescription>
                </div>
              </div>
            </SheetHeader>

            <ScrollArea className="flex-1">
              <div className="p-6 space-y-6">
                
                {/* Details */}
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground block mb-1">Category</span>
                    <span className="font-medium">{titleCase(exception.category)}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block mb-1">Assignee</span>
                    <span className="font-medium">{exception.assignedTo || "Unassigned"}</span>
                  </div>
                  {exception.contentId && (
                    <div>
                      <span className="text-muted-foreground block mb-1">Content ID</span>
                      <span className="font-mono text-xs break-all">{exception.contentId}</span>
                    </div>
                  )}
                  {exception.runId && (
                    <div>
                      <span className="text-muted-foreground block mb-1">Run ID</span>
                      <span className="font-mono text-xs break-all">{exception.runId}</span>
                    </div>
                  )}
                </div>

                {exception.technicalDetails && (
                  <div>
                    <h4 className="text-sm font-medium mb-2">Technical Details</h4>
                    <pre className="bg-muted p-3 rounded-md text-xs font-mono overflow-x-auto whitespace-pre-wrap border">
                      {exception.technicalDetails}
                    </pre>
                  </div>
                )}

                {exception.resolutionNotes && (
                  <div>
                    <h4 className="text-sm font-medium mb-2">Resolution Notes</h4>
                    <div className="bg-muted/50 p-3 rounded-md text-sm border">
                      {exception.resolutionNotes}
                    </div>
                  </div>
                )}

                <Separator />

                {/* Actions */}
                <div className="space-y-4">
                  <h4 className="text-sm font-medium">Actions</h4>
                  
                  <div className="flex items-center gap-2">
                    <Input 
                      placeholder="Assignee email..." 
                      className="max-w-[200px] text-sm" 
                      value={assigneeEmail}
                      onChange={e => setAssigneeEmail(e.target.value)}
                    />
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span tabIndex={0}>
                          <Button 
                            variant="secondary" 
                            size="sm" 
                            disabled={!canManageExceptions || !assigneeEmail}
                            onClick={() => handleAssign(assigneeEmail)}
                          >
                            <UserPlus className="h-4 w-4 mr-2" />
                            Assign
                          </Button>
                        </span>
                      </TooltipTrigger>
                      {!canManageExceptions && <TooltipContent>{ROLE_DENIED_MESSAGE.canManageExceptions}</TooltipContent>}
                    </Tooltip>

                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span tabIndex={0}>
                          <Button 
                            variant="outline" 
                            size="sm" 
                            disabled={!canManageExceptions || !user?.email}
                            onClick={() => user?.email && handleAssign(user.email)}
                          >
                            Assign to me
                          </Button>
                        </span>
                      </TooltipTrigger>
                      {!canManageExceptions && <TooltipContent>{ROLE_DENIED_MESSAGE.canManageExceptions}</TooltipContent>}
                    </Tooltip>
                  </div>

                  <div className="flex flex-col gap-2">
                    <Input 
                      placeholder="Transition note (optional)..." 
                      className="text-sm" 
                      value={transitionNote}
                      onChange={e => setTransitionNote(e.target.value)}
                    />
                    <div className="flex flex-wrap gap-2">
                      {['open', 'investigating', 'ignored'].includes(exception.status) && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span tabIndex={0}>
                              <Button 
                                size="sm" 
                                className="bg-emerald-600 hover:bg-emerald-700" 
                                disabled={!canManageExceptions || transitionMutation.isPending}
                                onClick={() => handleTransition('resolve')}
                              >
                                <CheckCircle className="h-4 w-4 mr-2" />
                                Resolve
                              </Button>
                            </span>
                          </TooltipTrigger>
                          {!canManageExceptions && <TooltipContent>{ROLE_DENIED_MESSAGE.canManageExceptions}</TooltipContent>}
                        </Tooltip>
                      )}

                      {['open'].includes(exception.status) && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span tabIndex={0}>
                              <Button 
                                size="sm" 
                                variant="secondary"
                                disabled={!canManageExceptions || transitionMutation.isPending}
                                onClick={() => handleTransition('investigate')}
                              >
                                <Search className="h-4 w-4 mr-2" />
                                Investigate
                              </Button>
                            </span>
                          </TooltipTrigger>
                          {!canManageExceptions && <TooltipContent>{ROLE_DENIED_MESSAGE.canManageExceptions}</TooltipContent>}
                        </Tooltip>
                      )}

                      {['open', 'investigating'].includes(exception.status) && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span tabIndex={0}>
                              <Button 
                                size="sm" 
                                variant="secondary"
                                disabled={!canManageExceptions || transitionMutation.isPending}
                                onClick={() => handleTransition('retry')}
                              >
                                <RefreshCw className="h-4 w-4 mr-2" />
                                Retry
                              </Button>
                            </span>
                          </TooltipTrigger>
                          {!canManageExceptions && <TooltipContent>{ROLE_DENIED_MESSAGE.canManageExceptions}</TooltipContent>}
                        </Tooltip>
                      )}

                      {['open', 'investigating'].includes(exception.status) && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span tabIndex={0}>
                              <Button 
                                size="sm" 
                                variant="outline"
                                disabled={!canManageExceptions || transitionMutation.isPending}
                                onClick={() => handleTransition('ignore')}
                              >
                                <Ban className="h-4 w-4 mr-2" />
                                Ignore
                              </Button>
                            </span>
                          </TooltipTrigger>
                          {!canManageExceptions && <TooltipContent>{ROLE_DENIED_MESSAGE.canManageExceptions}</TooltipContent>}
                        </Tooltip>
                      )}

                      {['resolved', 'ignored', 'closed'].includes(exception.status) && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span tabIndex={0}>
                              <Button 
                                size="sm" 
                                variant="outline"
                                disabled={!canManageExceptions || transitionMutation.isPending}
                                onClick={() => handleTransition('reopen')}
                              >
                                <RefreshCw className="h-4 w-4 mr-2" />
                                Reopen
                              </Button>
                            </span>
                          </TooltipTrigger>
                          {!canManageExceptions && <TooltipContent>{ROLE_DENIED_MESSAGE.canManageExceptions}</TooltipContent>}
                        </Tooltip>
                      )}
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Comments */}
                <div>
                  <h4 className="text-sm font-medium mb-4">Comments ({exception.comments?.length || 0})</h4>
                  <div className="space-y-4 mb-4">
                    {exception.comments?.map(comment => (
                      <div key={comment.id} className="bg-muted/30 border rounded-md p-3 text-sm">
                        <div className="flex justify-between items-center mb-1 text-xs text-muted-foreground">
                          <span className="font-medium text-foreground">{comment.author}</span>
                          <span>{formatDateTime(comment.timestamp)}</span>
                        </div>
                        <p className="whitespace-pre-wrap">{comment.body}</p>
                      </div>
                    ))}
                    {(!exception.comments || exception.comments.length === 0) && (
                      <p className="text-sm text-muted-foreground italic">No comments yet.</p>
                    )}
                  </div>
                  
                  <div className="space-y-2">
                    <Textarea 
                      placeholder="Add a comment..." 
                      className="text-sm min-h-[80px]"
                      value={commentText}
                      onChange={e => setCommentText(e.target.value)}
                    />
                    <div className="flex justify-end">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span tabIndex={0}>
                            <Button 
                              size="sm" 
                              disabled={!canManageExceptions || !commentText.trim() || commentMutation.isPending}
                              onClick={handleComment}
                            >
                              Post Comment
                            </Button>
                          </span>
                        </TooltipTrigger>
                        {!canManageExceptions && <TooltipContent>{ROLE_DENIED_MESSAGE.canManageExceptions}</TooltipContent>}
                      </Tooltip>
                    </div>
                  </div>
                </div>

              </div>
            </ScrollArea>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
