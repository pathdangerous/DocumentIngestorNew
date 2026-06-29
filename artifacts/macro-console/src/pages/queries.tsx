import { useState, useEffect } from "react";
import { useListQueries, useActivateQuery, useDeactivateQuery, getListQueriesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus, Search, Filter, Play, CheckCircle, XCircle } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePermissions, ROLE_DENIED_MESSAGE } from "@/lib/permissions";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { QueryBuilderDialog } from "@/components/queries/query-builder-dialog";
import { statusClasses } from "@/lib/format";
import { motion } from "framer-motion";

export default function Queries() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [channel, setChannel] = useState<string>("");
  const [status, setStatus] = useState<string>("");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingQueryId, setEditingQueryId] = useState<string | null>(null);

  const { data, isLoading } = useListQueries({
    search: debouncedSearch || undefined,
    channel: channel !== "all" && channel ? channel : undefined,
    status: status !== "all" && status ? status : undefined,
    page,
    pageSize,
  });

  const queryClient = useQueryClient();
  const { canManageEntities } = usePermissions();
  const { toast } = useToast();

  const activateQuery = useActivateQuery();
  const deactivateQuery = useDeactivateQuery();

  // Simple debounce
  // In a real app we'd use useDebounce, but writing a quick effect here
  useEffect(() => {
    const handler = setTimeout(() => { setDebouncedSearch(search); setPage(1); }, 300);
    return () => clearTimeout(handler);
  }, [search]);

  const handleToggleActive = (id: string, currentlyActive: boolean) => {
    if (!canManageEntities) return;
    const action = currentlyActive ? deactivateQuery : activateQuery;
    action.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Success", description: `Query ${currentlyActive ? 'deactivated' : 'activated'}.` });
        queryClient.invalidateQueries({ queryKey: getListQueriesQueryKey() });
      },
      onError: () => {
        toast({ title: "Error", description: "Failed to update query status.", variant: "destructive" });
      }
    });
  };

  const openEdit = (id: string) => {
    setEditingQueryId(id);
    setBuilderOpen(true);
  };

  const openCreate = () => {
    setEditingQueryId(null);
    setBuilderOpen(true);
  };

  return (
    <div className="p-6 space-y-6 flex flex-col h-full">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold tracking-tight">Query Studio</h1>
        <Tooltip>
          <TooltipTrigger asChild>
            <span>
              <Button onClick={openCreate} disabled={!canManageEntities}>
                <Plus className="mr-2 h-4 w-4" /> New Query
              </Button>
            </span>
          </TooltipTrigger>
          {!canManageEntities && (
            <TooltipContent>{ROLE_DENIED_MESSAGE.canManageEntities}</TooltipContent>
          )}
        </Tooltip>
      </div>

      <div className="flex gap-4 items-center">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search queries..."
            className="pl-8"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={channel} onValueChange={setChannel}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Channel" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Channels</SelectItem>
            <SelectItem value="serp">SERP</SelectItem>
            <SelectItem value="rss">RSS</SelectItem>
            <SelectItem value="api">API</SelectItem>
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="border rounded-md flex-1 overflow-auto bg-card">
        {isLoading ? (
          <div className="flex h-full items-center justify-center p-8">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : !data?.items.length ? (
          <div className="flex h-full flex-col items-center justify-center p-8 text-center">
            <Filter className="h-10 w-10 text-muted-foreground mb-4 opacity-20" />
            <p className="text-lg font-medium">No queries found</p>
            <p className="text-sm text-muted-foreground mt-1">Adjust your filters or create a new query.</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Name</TableHead>
                <TableHead>Indicator</TableHead>
                <TableHead>Channel</TableHead>
                <TableHead>Generated Query</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((query, i) => (
                <TableRow key={query.id} className="cursor-pointer group" onClick={() => openEdit(query.id)}>
                  <TableCell className="font-medium">{query.name}</TableCell>
                  <TableCell>{query.indicatorName || '-'}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="uppercase text-[10px] tracking-wider">{query.channel}</Badge>
                  </TableCell>
                  <TableCell>
                    <code className="text-xs text-muted-foreground bg-muted/50 px-2 py-1 rounded max-w-[300px] truncate block">
                      {query.generatedQuery}
                    </code>
                  </TableCell>
                  <TableCell>
                    <Badge className={statusClasses(query.isActive ? 'active' : 'inactive')} variant="outline">
                      {query.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className={query.isActive ? "text-amber-500 hover:text-amber-400" : "text-emerald-500 hover:text-emerald-400"}
                            disabled={!canManageEntities || activateQuery.isPending || deactivateQuery.isPending}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleActive(query.id, query.isActive);
                            }}
                          >
                            {query.isActive ? <XCircle className="h-4 w-4" /> : <CheckCircle className="h-4 w-4" />}
                          </Button>
                        </span>
                      </TooltipTrigger>
                      <TooltipContent>
                        {!canManageEntities ? ROLE_DENIED_MESSAGE.canManageEntities : (query.isActive ? "Deactivate" : "Activate")}
                      </TooltipContent>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
      
      {builderOpen && (
        <QueryBuilderDialog
          open={builderOpen}
          onOpenChange={setBuilderOpen}
          queryId={editingQueryId}
        />
      )}
    </div>
  );
}
