import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { useGetSource, useCreateSource, useUpdateSource, getGetSourceQueryKey, getListSourcesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { usePermissions } from "@/lib/permissions";
import { Loader2, Save } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { ScrollArea } from "@/components/ui/scroll-area";

const schema = z.object({
  name: z.string().min(1, "Name is required"),
  canonicalDomain: z.string().min(1, "Domain is required"),
  sourceType: z.string().min(1, "Type is required"),
  trustLevel: z.string().min(1, "Trust level is required"),
  country: z.string().min(1, "Country is required"),
  supportedContentTypes: z.string().optional(),
  aliases: z.string().optional(),
  indicatorCoverage: z.string().optional(),
  apiAvailable: z.boolean().default(false),
  apiBaseIdentifier: z.string().optional(),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

interface SourceFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sourceId: string | null;
}

export function SourceFormDialog({ open, onOpenChange, sourceId }: SourceFormDialogProps) {
  const isEditing = !!sourceId;
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { canManageEntities } = usePermissions();

  const { data: source, isLoading: isLoadingSource } = useGetSource(sourceId || "", {
    query: { enabled: open && isEditing, queryKey: getGetSourceQueryKey(sourceId || "") }
  });

  const createSource = useCreateSource();
  const updateSource = useUpdateSource();

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      canonicalDomain: "",
      sourceType: "",
      trustLevel: "high",
      country: "US",
      supportedContentTypes: "",
      aliases: "",
      indicatorCoverage: "",
      apiAvailable: false,
      apiBaseIdentifier: "",
      notes: "",
    }
  });

  useEffect(() => {
    if (source && isEditing && open) {
      form.reset({
        name: source.name,
        canonicalDomain: source.canonicalDomain,
        sourceType: source.sourceType,
        trustLevel: source.trustLevel,
        country: source.country,
        supportedContentTypes: source.supportedContentTypes?.join(", ") || "",
        aliases: source.aliases?.join(", ") || "",
        indicatorCoverage: source.indicatorCoverage?.join(", ") || "",
        apiAvailable: source.apiAvailable,
        apiBaseIdentifier: source.apiBaseIdentifier || "",
        notes: source.notes || "",
      });
    } else if (!isEditing && open) {
      form.reset({
        name: "",
        canonicalDomain: "",
        sourceType: "",
        trustLevel: "high",
        country: "US",
        supportedContentTypes: "article, dataset, press_release",
        aliases: "",
        indicatorCoverage: "",
        apiAvailable: false,
        apiBaseIdentifier: "",
        notes: "",
      });
    }
  }, [source, isEditing, open, form]);

  const onSubmit = (values: FormValues) => {
    if (!canManageEntities) return;

    const payload = {
      ...values,
      supportedContentTypes: values.supportedContentTypes ? values.supportedContentTypes.split(',').map(s => s.trim()).filter(Boolean) : [],
      aliases: values.aliases ? values.aliases.split(',').map(s => s.trim()).filter(Boolean) : [],
      indicatorCoverage: values.indicatorCoverage ? values.indicatorCoverage.split(',').map(s => s.trim()).filter(Boolean) : [],
    };

    if (isEditing) {
      updateSource.mutate({ id: sourceId!, data: payload }, {
        onSuccess: () => {
          toast({ title: "Success", description: "Source updated successfully." });
          queryClient.invalidateQueries({ queryKey: getListSourcesQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetSourceQueryKey(sourceId!) });
          onOpenChange(false);
        },
        onError: () => toast({ title: "Error", description: "Failed to update source.", variant: "destructive" })
      });
    } else {
      createSource.mutate({ data: payload }, {
        onSuccess: () => {
          toast({ title: "Success", description: "Source created successfully." });
          queryClient.invalidateQueries({ queryKey: getListSourcesQueryKey() });
          onOpenChange(false);
        },
        onError: () => toast({ title: "Error", description: "Failed to create source.", variant: "destructive" })
      });
    }
  };

  const isSaving = createSource.isPending || updateSource.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col p-0 gap-0">
        <DialogHeader className="px-6 py-4 border-b">
          <DialogTitle>{isEditing ? "Edit Source" : "New Source"}</DialogTitle>
          <DialogDescription>Configure a data source for ingestion.</DialogDescription>
        </DialogHeader>

        {(isEditing && isLoadingSource) ? (
          <div className="flex h-40 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <ScrollArea className="flex-1 px-6 py-4">
            <Form {...form}>
              <form id="source-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <FormField control={form.control} name="name" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Name *</FormLabel>
                      <FormControl><Input placeholder="e.g. Bureau of Labor Statistics" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="canonicalDomain" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Canonical Domain *</FormLabel>
                      <FormControl><Input placeholder="e.g. bls.gov" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <FormField control={form.control} name="sourceType" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Source Type *</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="government">Government</SelectItem>
                          <SelectItem value="central_bank">Central Bank</SelectItem>
                          <SelectItem value="international_org">International Org</SelectItem>
                          <SelectItem value="news">News</SelectItem>
                          <SelectItem value="research">Research</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="trustLevel" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Trust Level *</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select trust level" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="official">Official</SelectItem>
                          <SelectItem value="high">High</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="low">Low</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="country" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Country *</FormLabel>
                      <FormControl><Input placeholder="e.g. US" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>

                <div className="space-y-4 border p-4 rounded-md">
                  <h4 className="text-sm font-semibold">Arrays (Comma separated)</h4>
                  <div className="grid grid-cols-1 gap-4">
                    <FormField control={form.control} name="supportedContentTypes" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Supported Content Types</FormLabel>
                        <FormControl><Input placeholder="article, dataset, press_release" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="aliases" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Aliases</FormLabel>
                        <FormControl><Input placeholder="BLS, Bureau of Labor" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="indicatorCoverage" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Indicator Coverage (Codes)</FormLabel>
                        <FormControl><Input placeholder="CPIAUCSL, PAYEMS" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>
                </div>

                <div className="space-y-4 border p-4 rounded-md bg-muted/10">
                  <h4 className="text-sm font-semibold">API Settings</h4>
                  <FormField control={form.control} name="apiAvailable" render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4 shadow-sm bg-background">
                      <FormControl>
                        <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel>API Available</FormLabel>
                        <FormDescription>
                          Check this if the source provides a public API we can query directly.
                        </FormDescription>
                      </div>
                    </FormItem>
                  )} />
                  
                  <FormField control={form.control} name="apiBaseIdentifier" render={({ field }) => (
                    <FormItem>
                      <FormLabel>API Base Identifier</FormLabel>
                      <FormControl><Input placeholder="e.g. BLS_V2" {...field} /></FormControl>
                      <FormDescription>Internal identifier used by our API connectors</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>

                <FormField control={form.control} name="notes" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Internal Notes</FormLabel>
                    <FormControl><Textarea placeholder="Any specific scraping details, rate limits, or context..." className="h-20" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

              </form>
            </Form>
          </ScrollArea>
        )}

        <DialogFooter className="px-6 py-4 border-t bg-muted/10">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" form="source-form" disabled={isSaving || !canManageEntities || isLoadingSource}>
            {isSaving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
            <Save className="h-4 w-4 mr-2" />
            Save Source
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}