import { useListAuditLogs } from "@workspace/api-client-react";
import { Loader2, Search, Filter } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useState, useEffect } from "react";
import { useDebounce } from "@/hooks/use-debounce";
import { Pagination } from "@/components/ui/pagination";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/format";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function Audit() {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 500);
  const [action, setAction] = useState<string>("all");
  const [entityType, setEntityType] = useState<string>("all");
  const [page, setPage] = useState(1);
  const pageSize = 50;

  const { data, isLoading } = useListAuditLogs({
    search: debouncedSearch || undefined,
    action: action !== "all" ? action : undefined,
    entityType: entityType !== "all" ? entityType : undefined,
    page,
    pageSize,
  });

  const [selectedLog, setSelectedLog] = useState<any>(null);

  return (
    <div className="p-6 space-y-6 flex flex-col h-[calc(100vh-4rem)]">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">Audit Logs</h1>
        <p className="text-sm text-muted-foreground">Immutable history of all system configuration and status changes.</p>
      </div>

      <div className="flex items-center gap-4 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search user, entity, or ID..." 
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="pl-9"
          />
        </div>
        <Select value={action} onValueChange={(val) => { setAction(val); setPage(1); }}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Action Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Actions</SelectItem>
            <SelectItem value="create">Create</SelectItem>
            <SelectItem value="update">Update</SelectItem>
            <SelectItem value="delete">Delete</SelectItem>
            <SelectItem value="status_change">Status Change</SelectItem>
            <SelectItem value="login">Login / Auth</SelectItem>
          </SelectContent>
        </Select>
        <Select value={entityType} onValueChange={(val) => { setEntityType(val); setPage(1); }}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Entity Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Entities</SelectItem>
            <SelectItem value="indicator">Indicators</SelectItem>
            <SelectItem value="source">Sources</SelectItem>
            <SelectItem value="query">Queries</SelectItem>
            <SelectItem value="settings">Settings</SelectItem>
            <SelectItem value="user">Users</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="border rounded-md bg-card/50 flex-1 overflow-hidden flex flex-col">
        <div className="flex-1 overflow-auto">
          <Table>
            <TableHeader className="bg-muted/50 sticky top-0 z-10 backdrop-blur">
              <TableRow>
                <TableHead className="w-[180px]">Timestamp</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Entity Type</TableHead>
                <TableHead>Entity ID</TableHead>
                <TableHead className="text-right">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center">
                    <Loader2 className="h-6 w-6 animate-spin text-primary mx-auto" />
                  </TableCell>
                </TableRow>
              ) : data?.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                    No audit logs found.
                  </TableCell>
                </TableRow>
              ) : (
                data?.items.map((log) => (
                  <TableRow key={log.id} className="hover:bg-muted/30">
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap font-mono">
                      {formatDateTime(log.timestamp)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm">{log.userName}</span>
                        <Badge variant="secondary" className="text-[10px] uppercase">{log.role}</Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs font-mono">{log.action}</Badge>
                    </TableCell>
                    <TableCell className="text-sm">{log.entityType}</TableCell>
                    <TableCell className="text-xs font-mono text-muted-foreground">{log.entityId || "—"}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" onClick={() => setSelectedLog(log)}>
                        View Diff
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
        {data && data.total > pageSize && (
          <div className="p-4 border-t bg-card">
            {/* Pagination placeholder - Assuming we add a basic prev/next if we don't have the full component handy, but we do have one in components/ui. Let's just use buttons for now for simplicity if Pagination doesn't work */}
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                Showing {((page - 1) * pageSize) + 1} to {Math.min(page * pageSize, data.total)} of {data.total}
              </span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
                <Button variant="outline" size="sm" disabled={page * pageSize >= data.total} onClick={() => setPage(p => p + 1)}>Next</Button>
              </div>
            </div>
          </div>
        )}
      </div>

      <Dialog open={!!selectedLog} onOpenChange={(o) => !o && setSelectedLog(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Audit Log Details</DialogTitle>
          </DialogHeader>
          {selectedLog && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-4 bg-muted/30 p-4 rounded-md border">
                <div><span className="text-muted-foreground">Action:</span> <span className="font-mono">{selectedLog.action}</span></div>
                <div><span className="text-muted-foreground">Time:</span> {formatDateTime(selectedLog.timestamp)}</div>
                <div><span className="text-muted-foreground">User:</span> {selectedLog.userName} ({selectedLog.role})</div>
                <div><span className="text-muted-foreground">Entity:</span> {selectedLog.entityType} ({selectedLog.entityId || "N/A"})</div>
              </div>

              {selectedLog.sessionMeta && (
                <div>
                  <h4 className="font-medium mb-2">Session Meta</h4>
                  <pre className="bg-muted p-3 rounded-md border text-xs overflow-auto max-h-32 text-muted-foreground">
                    {selectedLog.sessionMeta}
                  </pre>
                </div>
              )}

              {selectedLog.previousValue && (
                <div>
                  <h4 className="font-medium mb-2 text-rose-400">Previous Value</h4>
                  <pre className="bg-rose-500/10 border-rose-500/20 p-3 rounded-md border text-xs overflow-auto max-h-48 text-rose-200">
                    {selectedLog.previousValue}
                  </pre>
                </div>
              )}

              {selectedLog.newValue && (
                <div>
                  <h4 className="font-medium mb-2 text-emerald-400">New Value</h4>
                  <pre className="bg-emerald-500/10 border-emerald-500/20 p-3 rounded-md border text-xs overflow-auto max-h-48 text-emerald-200">
                    {selectedLog.newValue}
                  </pre>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
