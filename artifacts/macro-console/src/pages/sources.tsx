import { useState, useEffect } from "react";
import { useListSources, useActivateSource, useDeactivateSource, getListSourcesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus, Search, Filter, CheckCircle, XCircle, ChevronRight, Globe } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePermissions, ROLE_DENIED_MESSAGE } from "@/lib/permissions";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { statusClasses } from "@/lib/format";
import { SourceFormDialog } from "@/components/sources/source-form-dialog";
import { SourceDetailSheet } from "@/components/sources/source-detail-sheet";

export default function Sources() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sourceType, setSourceType] = useState<string>("all");
  const [status, setStatus] = useState<string>("all");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [formOpen, setFormOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { data, isLoading } = useListSources({
    search: debouncedSearch || undefined,
    sourceType: sourceType !== "all" ? sourceType : undefined,
    status: status !== "all" ? status : undefined,
    page,
    pageSize,
  });

  const queryClient = useQueryClient();
  const { canManageEntities } = usePermissions();
  const { toast } = useToast();

  const activateSource = useActivateSource();
  const deactivateSource = useDeactivateSource();

  useEffect(() => {
    const handler = setTimeout(() => { setDebouncedSearch(search); setPage(1); }, 300);
    return () => clearTimeout(handler);
  }, [search]);

  const handleToggleActive = (id: string, currentlyActive: boolean) => {
    if (!canManageEntities) return;
    const action = currentlyActive ? deactivateSource : activateSource;
    action.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Success", description: `Source ${currentlyActive ? 'deactivated' : 'activated'}.` });
        queryClient.invalidateQueries({ queryKey: getListSourcesQueryKey() });
      },
      onError: () => {
        toast({ title: "Error", description: "Failed to update source status.", variant: "destructive" });
      }
    });
  };

  const openDetail = (id: string) => {
    setSelectedId(id);
    setDetailOpen(true);
  };

  const openCreate = () => {
    setSelectedId(null);
    setFormOpen(true);
  };

  const openEdit = (id: string) => {
    setSelectedId(id);
    setFormOpen(true);
  };

  return (
    <div className="p-6 space-y-6 flex flex-col h-full overflow-hidden">
      <div className="flex justify-between items-center shrink-0">
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
          <Globe className="h-8 w-8 text-primary" />
          Sources
        </h1>
        <Tooltip>
          <TooltipTrigger asChild>
            <span>
              <Button onClick={openCreate} disabled={!canManageEntities}>
                <Plus className="mr-2 h-4 w-4" /> New Source
              </Button>
            </span>
          </TooltipTrigger>
          {!canManageEntities && (
            <TooltipContent>{ROLE_DENIED_MESSAGE.canManageEntities}</TooltipContent>
          )}
        </Tooltip>
      </div>

      <div className="flex gap-4 items-center shrink-0">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search sources..."
            className="pl-8"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <Select value={sourceType} onValueChange={(v) => { setSourceType(v); setPage(1); }}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Source Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="government">Government</SelectItem>
            <SelectItem value="central_bank">Central Bank</SelectItem>
            <SelectItem value="international_org">International Org</SelectItem>
            <SelectItem value="news">News</SelectItem>
            <SelectItem value="research">Research</SelectItem>
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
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
            <p className="text-lg font-medium">No sources found</p>
            <p className="text-sm text-muted-foreground mt-1">Adjust your filters or create a new source.</p>
          </div>
        ) : (
          <Table>
            <TableHeader className="sticky top-0 bg-card z-10 shadow-[0_1px_0_0_hsl(var(--border))]">
              <TableRow className="hover:bg-transparent">
                <TableHead>Name</TableHead>
                <TableHead>Domain</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Trust Level</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((source) => (
                <TableRow key={source.id} className="cursor-pointer group hover:bg-muted/50" onClick={() => openDetail(source.id)}>
                  <TableCell className="font-medium">{source.name}</TableCell>
                  <TableCell className="text-muted-foreground">{source.canonicalDomain}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="capitalize">{source.sourceType.replace('_', ' ')}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="capitalize">{source.trustLevel}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge className={statusClasses(source.isActive ? 'active' : 'inactive')} variant="outline">
                      {source.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right flex justify-end items-center gap-2">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className={source.isActive ? "text-amber-500 hover:text-amber-400" : "text-emerald-500 hover:text-emerald-400"}
                            disabled={!canManageEntities || activateSource.isPending || deactivateSource.isPending}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleActive(source.id, source.isActive);
                            }}
                          >
                            {source.isActive ? <XCircle className="h-4 w-4" /> : <CheckCircle className="h-4 w-4" />}
                          </Button>
                        </span>
                      </TooltipTrigger>
                      <TooltipContent>
                        {!canManageEntities ? ROLE_DENIED_MESSAGE.canManageEntities : (source.isActive ? "Deactivate" : "Activate")}
                      </TooltipContent>
                    </Tooltip>
                    <ChevronRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {data && data.total > pageSize && (
        <div className="flex justify-between items-center shrink-0">
          <p className="text-sm text-muted-foreground">
            Showing {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, data.total)} of {data.total}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(p => p + 1)}
              disabled={page * pageSize >= data.total}
            >
              Next
            </Button>
          </div>
        </div>
      )}
      
      {formOpen && (
        <SourceFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          sourceId={selectedId}
        />
      )}

      {detailOpen && selectedId && (
        <SourceDetailSheet
          open={detailOpen}
          onOpenChange={setDetailOpen}
          sourceId={selectedId}
          onEdit={() => {
            setDetailOpen(false);
            openEdit(selectedId);
          }}
        />
      )}
    </div>
  );
}