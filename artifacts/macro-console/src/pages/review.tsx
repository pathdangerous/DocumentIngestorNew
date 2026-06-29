import { useState } from "react";
import { useListReviewTasks } from "@workspace/api-client-react";
import { Loader2, CheckCircle2, AlertTriangle } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { statusClasses, formatConfidence, formatDate } from "@/lib/format";
import { ReviewTaskSheet } from "@/components/review/review-task-sheet";

export default function Review() {
  const [page, setPage] = useState(1);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const { data, isLoading } = useListReviewTasks({
    page,
    pageSize: 50,
  });

  return (
    <div className="p-6 space-y-6 flex flex-col h-[calc(100vh-theme(spacing.16))]">
      <div className="flex justify-between items-center shrink-0">
        <h1 className="text-3xl font-bold tracking-tight">Review Queue</h1>
      </div>

      <div className="border rounded-md flex-1 overflow-auto bg-card">
        <Table>
          <TableHeader className="sticky top-0 bg-card z-10 shadow-sm">
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Indicator</TableHead>
              <TableHead>Created</TableHead>
              <TableHead>Confidence</TableHead>
              <TableHead>Warnings</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Assignee</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center">
                  <Loader2 className="h-6 w-6 animate-spin text-primary mx-auto" />
                </TableCell>
              </TableRow>
            ) : data?.items?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                  No tasks in the review queue.
                </TableCell>
              </TableRow>
            ) : (
              data?.items.map((task) => (
                <TableRow 
                  key={task.id}
                  className="cursor-pointer hover:bg-muted/50 transition-colors"
                  onClick={() => setSelectedTaskId(task.id)}
                >
                  <TableCell className="font-medium truncate max-w-[300px]">{task.title}</TableCell>
                  <TableCell>{task.indicatorName || '-'}</TableCell>
                  <TableCell>{formatDate(task.createdAt)}</TableCell>
                  <TableCell>{formatConfidence(task.confidence)}</TableCell>
                  <TableCell>
                    {task.warningsCount ? (
                      <div className="flex items-center text-amber-500 gap-1">
                        <AlertTriangle className="h-3 w-3" />
                        <span>{task.warningsCount}</span>
                      </div>
                    ) : (
                      <div className="text-emerald-500">
                        <CheckCircle2 className="h-4 w-4" />
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={statusClasses(task.status)}>
                      {task.status}
                    </Badge>
                  </TableCell>
                  <TableCell>{task.assignedTo || 'Unassigned'}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <ReviewTaskSheet
        id={selectedTaskId}
        open={!!selectedTaskId}
        onOpenChange={(open) => !open && setSelectedTaskId(null)}
      />
    </div>
  );
}
