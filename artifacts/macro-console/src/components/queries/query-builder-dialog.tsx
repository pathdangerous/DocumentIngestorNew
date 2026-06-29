import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useGetQuery, useCreateQuery, useUpdateQuery, useBuildQueryPreview, useTestQuery, useListIndicators, getListQueriesQueryKey, getGetQueryQueryKey, QueryFields } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { usePermissions, ROLE_DENIED_MESSAGE } from "@/lib/permissions";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Play, Save } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface QueryBuilderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  queryId: string | null;
}

export function QueryBuilderDialog({ open, onOpenChange, queryId }: QueryBuilderDialogProps) {
  const isEditing = !!queryId;
  const { canManageEntities } = usePermissions();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState<Partial<QueryFields> & { name: string }>({
    name: "",
    channel: "serp",
    indicatorId: "",
    searchTerms: [],
    exactPhrases: [],
    includedDomains: [],
  });

  const [previewQuery, setPreviewQuery] = useState("");

  const { data: indicators } = useListIndicators({ pageSize: 100 });
  const { data: existingQuery, isLoading: isLoadingQuery } = useGetQuery(queryId || "", {
    query: { enabled: open && isEditing, queryKey: getGetQueryQueryKey(queryId || "") }
  });

  const createQuery = useCreateQuery();
  const updateQuery = useUpdateQuery();
  const buildPreview = useBuildQueryPreview();
  const testQuery = useTestQuery();

  useEffect(() => {
    if (existingQuery && open && isEditing) {
      setFormData({
        name: existingQuery.name,
        indicatorId: existingQuery.indicatorId || "",
        channel: existingQuery.channel,
        searchTerms: existingQuery.searchTerms || [],
        exactPhrases: existingQuery.exactPhrases || [],
        includedDomains: existingQuery.includedDomains || [],
        excludedDomains: existingQuery.excludedDomains || [],
        includedWords: existingQuery.includedWords || [],
        excludedWords: existingQuery.excludedWords || [],
      });
      setPreviewQuery(existingQuery.generatedQuery || "");
    } else if (!isEditing && open) {
      setFormData({
        name: "",
        channel: "serp",
        indicatorId: "",
        searchTerms: [],
        exactPhrases: [],
        includedDomains: [],
        excludedDomains: [],
        includedWords: [],
        excludedWords: [],
      });
      setPreviewQuery("");
    }
  }, [existingQuery, open, isEditing]);

  const updatePreview = () => {
    if (formData.channel) {
      buildPreview.mutate({ data: formData }, {
        onSuccess: (res) => {
          setPreviewQuery(res.generatedQuery);
        }
      });
    }
  };

  const handleChange = (key: keyof typeof formData, value: any) => {
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  const handleArrayChange = (key: keyof typeof formData, value: string) => {
    const arr = value.split(',').map(s => s.trim()).filter(Boolean);
    setFormData(prev => ({ ...prev, [key]: arr }));
  };

  const handleSave = () => {
    if (!formData.name) {
      toast({ title: "Error", description: "Name is required", variant: "destructive" });
      return;
    }

    const payload = {
      ...formData,
      indicatorId: formData.indicatorId || undefined
    };

    if (isEditing) {
      updateQuery.mutate({ id: queryId!, data: payload as any }, {
        onSuccess: () => {
          toast({ title: "Success", description: "Query updated." });
          queryClient.invalidateQueries({ queryKey: getListQueriesQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetQueryQueryKey(queryId!) });
          onOpenChange(false);
        },
        onError: () => toast({ title: "Error", description: "Failed to update query.", variant: "destructive" })
      });
    } else {
      createQuery.mutate({ data: payload as any }, {
        onSuccess: () => {
          toast({ title: "Success", description: "Query created." });
          queryClient.invalidateQueries({ queryKey: getListQueriesQueryKey() });
          onOpenChange(false);
        },
        onError: () => toast({ title: "Error", description: "Failed to create query.", variant: "destructive" })
      });
    }
  };

  const handleTest = () => {
    testQuery.mutate({ data: formData }, {
      onSuccess: () => {
        toast({ title: "Test Complete", description: `Found results.` });
      },
      onError: () => {
        toast({ title: "Test Failed", description: "Failed to run query test.", variant: "destructive" });
      }
    });
  };

  const isSaving = createQuery.isPending || updateQuery.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col p-0 gap-0">
        <DialogHeader className="px-6 py-4 border-b">
          <DialogTitle>{isEditing ? "Edit Query" : "New Query"}</DialogTitle>
          <DialogDescription>Configure query parameters and test live results.</DialogDescription>
        </DialogHeader>

        {isLoadingQuery ? (
          <div className="flex h-40 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <div className="flex flex-1 overflow-hidden">
            <ScrollArea className="w-1/2 border-r p-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Name *</Label>
                  <Input 
                    value={formData.name || ""} 
                    onChange={e => handleChange("name", e.target.value)} 
                    placeholder="e.g. US CPI Core Releases"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Indicator</Label>
                  <Select value={formData.indicatorId || "none"} onValueChange={v => handleChange("indicatorId", v === "none" ? "" : v)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select indicator..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      {indicators?.items.map(ind => (
                        <SelectItem key={ind.id} value={ind.id}>{ind.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Channel</Label>
                  <Select value={formData.channel} onValueChange={v => { handleChange("channel", v); updatePreview(); }}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="serp">SERP (Search Engine)</SelectItem>
                      <SelectItem value="rss">RSS</SelectItem>
                      <SelectItem value="api">API</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Search Terms (comma separated)</Label>
                  <Input 
                    value={formData.searchTerms?.join(", ") || ""} 
                    onChange={e => handleArrayChange("searchTerms", e.target.value)} 
                    onBlur={updatePreview}
                    placeholder="cpi, inflation, bls"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Exact Phrases (comma separated)</Label>
                  <Input 
                    value={formData.exactPhrases?.join(", ") || ""} 
                    onChange={e => handleArrayChange("exactPhrases", e.target.value)} 
                    onBlur={updatePreview}
                    placeholder="consumer price index"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Included Domains (comma separated)</Label>
                  <Input 
                    value={formData.includedDomains?.join(", ") || ""} 
                    onChange={e => handleArrayChange("includedDomains", e.target.value)} 
                    onBlur={updatePreview}
                    placeholder="bls.gov, federalreserve.gov"
                  />
                </div>
              </div>
            </ScrollArea>

            <div className="w-1/2 flex flex-col bg-muted/20">
              <div className="p-4 border-b bg-muted/40">
                <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">Live Preview</Label>
                <code className="text-sm font-mono text-primary break-all">
                  {buildPreview.isPending ? <Loader2 className="h-4 w-4 animate-spin inline" /> : (previewQuery || "No query generated yet.")}
                </code>
              </div>

              <div className="flex-1 p-4 overflow-hidden flex flex-col">
                <div className="flex justify-between items-center mb-4">
                  <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Test Results</Label>
                  <Button size="sm" variant="secondary" onClick={handleTest} disabled={testQuery.isPending || !canManageEntities}>
                    {testQuery.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Play className="h-4 w-4 mr-2" />}
                    Run Test
                  </Button>
                </div>
                
                <ScrollArea className="flex-1 border rounded-md bg-background">
                  {testQuery.data ? (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Title</TableHead>
                          <TableHead>Source</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {testQuery.data.results.length === 0 && (
                          <TableRow>
                            <TableCell colSpan={2} className="text-center text-muted-foreground py-8">No results found.</TableCell>
                          </TableRow>
                        )}
                        {testQuery.data.results.map((r, i) => (
                          <TableRow key={i}>
                            <TableCell className="max-w-[200px] truncate" title={r.title}>{r.title}</TableCell>
                            <TableCell className="text-muted-foreground text-xs">{r.domain}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <div className="flex h-full items-center justify-center text-muted-foreground text-sm p-8 text-center">
                      Click "Run Test" to fetch live sample results for this query configuration.
                    </div>
                  )}
                </ScrollArea>
              </div>
            </div>
          </div>
        )}

        <DialogFooter className="px-6 py-4 border-t bg-muted/10">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSave} disabled={isSaving || !canManageEntities}>
            {isSaving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
            <Save className="h-4 w-4 mr-2" />
            Save Query
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
