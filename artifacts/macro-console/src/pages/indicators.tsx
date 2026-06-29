import { useState, useEffect } from "react";
import { useListIndicators, useActivateIndicator, useDeactivateIndicator, getListIndicatorsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus, Search, Filter, CheckCircle, XCircle, ChevronRight, Activity } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePermissions, ROLE_DENIED_MESSAGE } from "@/lib/permissions";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { statusClasses } from "@/lib/format";
import { IndicatorFormDialog } from "@/components/indicators/indicator-form-dialog";
import { IndicatorDetailSheet } from "@/components/indicators/indicator-detail-sheet";

export default function Indicators() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [status, setStatus] = useState<string>("all");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [formOpen, setFormOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { data, isLoading } = useListIndicators({
    search: debouncedSearch || undefined,
    category: category !== "all" ? category : undefined,
    status: status !== "all" ? status : undefined,
    page,
    pageSize,
  });

  const queryClient = useQueryClient();
  const { canManageEntities } = usePermissions();
  const { toast } = useToast();

  const activateIndicator = useActivateIndicator();
  const deactivateIndicator = useDeactivateIndicator();

  useEffect(() => {
    const handler = setTimeout(() => { setDebouncedSearch(search); setPage(1); }, 300);
    return () => clearTimeout(handler);
  }, [search]);

  const handleToggleActive = (id: string, currentlyActive: boolean) => {
    if (!canManageEntities) return;
    const action = currentlyActive ? deactivateIndicator : activateIndicator;
    action.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Success", description: `Indicator ${currentlyActive ? 'deactivated' : 'activated'}.` });
        queryClient.invalidateQueries({ queryKey: getListIndicatorsQueryKey() });
      },
      onError: () => {
        toast({ title: "Error", description: "Failed to update indicator status.", variant: "destructive" });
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
          <Activity className="h-8 w-8 text-primary" />
          Indicators
        </h1>
        <Tooltip>
          <TooltipTrigger asChild>
            <span>
              <Button onClick={openCreate} disabled={!canManageEntities}>
                <Plus className="mr-2 h-4 w-4" /> New Indicator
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
            placeholder="Search indicators..."
            className="pl-8"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <Select value={category} onValueChange={(v) => { setCategory(v); setPage(1); }}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            <SelectItem value="inflation">Inflation</SelectItem>
            <SelectItem value="employment">Employment</SelectItem>
            <SelectItem value="gdp">GDP</SelectItem>
            <SelectItem value="housing">Housing</SelectItem>
            <SelectItem value="manufacturing">Manufacturing</SelectItem>
            <SelectItem value="trade">Trade</SelectItem>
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
            <p className="text-lg font-medium">No indicators found</p>
            <p className="text-sm text-muted-foreground mt-1">Adjust your filters or create a new indicator.</p>
          </div>
        ) : (
          <Table>
            <TableHeader className="sticky top-0 bg-card z-10 shadow-[0_1px_0_0_hsl(var(--border))]">
              <TableRow className="hover:bg-transparent">
                <TableHead>Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Geography</TableHead>
                <TableHead>Frequency</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((indicator) => (
                <TableRow key={indicator.id} className="cursor-pointer group hover:bg-muted/50" onClick={() => openDetail(indicator.id)}>
                  <TableCell className="font-mono text-xs">{indicator.code}</TableCell>
                  <TableCell className="font-medium">{indicator.name}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="capitalize">{indicator.category}</Badge>
                  </TableCell>
                  <TableCell>{indicator.geography}</TableCell>
                  <TableCell className="capitalize">{indicator.frequency}</TableCell>
                  <TableCell>
                    <Badge className={statusClasses(indicator.isActive ? 'active' : 'inactive')} variant="outline">
                      {indicator.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right flex justify-end items-center gap-2">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className={indicator.isActive ? "text-amber-500 hover:text-amber-400" : "text-emerald-500 hover:text-emerald-400"}
                            disabled={!canManageEntities || activateIndicator.isPending || deactivateIndicator.isPending}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleActive(indicator.id, indicator.isActive);
                            }}
                          >
                            {indicator.isActive ? <XCircle className="h-4 w-4" /> : <CheckCircle className="h-4 w-4" />}
                          </Button>
                        </span>
                      </TooltipTrigger>
                      <TooltipContent>
                        {!canManageEntities ? ROLE_DENIED_MESSAGE.canManageEntities : (indicator.isActive ? "Deactivate" : "Activate")}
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
        <IndicatorFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          indicatorId={selectedId}
        />
      )}

      {detailOpen && selectedId && (
        <IndicatorDetailSheet
          open={detailOpen}
          onOpenChange={setDetailOpen}
          indicatorId={selectedId}
          onEdit={() => {
            setDetailOpen(false);
            openEdit(selectedId);
          }}
        />
      )}
    </div>
  );
}