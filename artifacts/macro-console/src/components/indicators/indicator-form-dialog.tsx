import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useGetIndicator, useCreateIndicator, useUpdateIndicator, getGetIndicatorQueryKey, getListIndicatorsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { usePermissions } from "@/lib/permissions";
import { Loader2, Save } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { ScrollArea } from "@/components/ui/scroll-area";

const schema = z.object({
  name: z.string().min(1, "Name is required"),
  code: z.string().min(1, "Code is required"),
  category: z.string().min(1, "Category is required"),
  geography: z.string().min(1, "Geography is required"),
  description: z.string().optional(),
  unit: z.string().min(1, "Unit is required"),
  frequency: z.string().min(1, "Frequency is required"),
  officialSource: z.string().min(1, "Official Source is required"),
  releaseType: z.string().min(1, "Release Type is required"),
  defaultRecencyDays: z.coerce.number().optional().default(30),
});

type FormValues = z.infer<typeof schema>;

interface IndicatorFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  indicatorId: string | null;
}

export function IndicatorFormDialog({ open, onOpenChange, indicatorId }: IndicatorFormDialogProps) {
  const isEditing = !!indicatorId;
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { canManageEntities } = usePermissions();

  const { data: indicator, isLoading: isLoadingIndicator } = useGetIndicator(indicatorId || "", {
    query: { enabled: open && isEditing, queryKey: getGetIndicatorQueryKey(indicatorId || "") }
  });

  const createIndicator = useCreateIndicator();
  const updateIndicator = useUpdateIndicator();

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      code: "",
      category: "",
      geography: "US",
      description: "",
      unit: "",
      frequency: "",
      officialSource: "",
      releaseType: "",
      defaultRecencyDays: 30,
    }
  });

  useEffect(() => {
    if (indicator && isEditing && open) {
      form.reset({
        name: indicator.name,
        code: indicator.code,
        category: indicator.category,
        geography: indicator.geography,
        description: indicator.description || "",
        unit: indicator.unit,
        frequency: indicator.frequency,
        officialSource: indicator.officialSource,
        releaseType: indicator.releaseType,
        defaultRecencyDays: indicator.defaultRecencyDays,
      });
    } else if (!isEditing && open) {
      form.reset({
        name: "",
        code: "",
        category: "",
        geography: "US",
        description: "",
        unit: "",
        frequency: "",
        officialSource: "",
        releaseType: "",
        defaultRecencyDays: 30,
      });
    }
  }, [indicator, isEditing, open, form]);

  const onSubmit = (values: FormValues) => {
    if (!canManageEntities) return;

    if (isEditing) {
      updateIndicator.mutate({ id: indicatorId!, data: values }, {
        onSuccess: () => {
          toast({ title: "Success", description: "Indicator updated successfully." });
          queryClient.invalidateQueries({ queryKey: getListIndicatorsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetIndicatorQueryKey(indicatorId!) });
          onOpenChange(false);
        },
        onError: () => toast({ title: "Error", description: "Failed to update indicator.", variant: "destructive" })
      });
    } else {
      createIndicator.mutate({ data: values }, {
        onSuccess: () => {
          toast({ title: "Success", description: "Indicator created successfully." });
          queryClient.invalidateQueries({ queryKey: getListIndicatorsQueryKey() });
          onOpenChange(false);
        },
        onError: () => toast({ title: "Error", description: "Failed to create indicator.", variant: "destructive" })
      });
    }
  };

  const isSaving = createIndicator.isPending || updateIndicator.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col p-0 gap-0">
        <DialogHeader className="px-6 py-4 border-b">
          <DialogTitle>{isEditing ? "Edit Indicator" : "New Indicator"}</DialogTitle>
          <DialogDescription>Define a macroeconomic indicator to track.</DialogDescription>
        </DialogHeader>

        {(isEditing && isLoadingIndicator) ? (
          <div className="flex h-40 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <ScrollArea className="flex-1 px-6 py-4">
            <Form {...form}>
              <form id="indicator-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <FormField control={form.control} name="name" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Name *</FormLabel>
                      <FormControl><Input placeholder="e.g. Consumer Price Index" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="code" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Code *</FormLabel>
                      <FormControl><Input placeholder="e.g. CPIAUCSL" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField control={form.control} name="category" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Category *</FormLabel>
                      <FormControl><Input placeholder="e.g. inflation" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="geography" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Geography *</FormLabel>
                      <FormControl><Input placeholder="e.g. US" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>

                <FormField control={form.control} name="description" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl><Textarea placeholder="Indicator details..." className="h-20" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <div className="grid grid-cols-3 gap-4">
                  <FormField control={form.control} name="unit" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Unit *</FormLabel>
                      <FormControl><Input placeholder="e.g. Index 1982-1984=100" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="frequency" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Frequency *</FormLabel>
                      <FormControl><Input placeholder="e.g. monthly" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="releaseType" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Release Type *</FormLabel>
                      <FormControl><Input placeholder="e.g. official" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField control={form.control} name="officialSource" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Official Source *</FormLabel>
                      <FormControl><Input placeholder="e.g. Bureau of Labor Statistics" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="defaultRecencyDays" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Default Recency Days</FormLabel>
                      <FormControl><Input type="number" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>
              </form>
            </Form>
          </ScrollArea>
        )}

        <DialogFooter className="px-6 py-4 border-t bg-muted/10">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" form="indicator-form" disabled={isSaving || !canManageEntities || isLoadingIndicator}>
            {isSaving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
            <Save className="h-4 w-4 mr-2" />
            Save Indicator
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}