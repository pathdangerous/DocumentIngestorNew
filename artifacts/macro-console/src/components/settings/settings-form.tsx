import { useState } from "react";
import { useForm } from "react-hook-form";
import { useUpdateSettings, getGetSettingsQueryKey } from "@workspace/api-client-react";
import type { Settings, SettingsUpdate } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Loader2, Save } from "lucide-react";
import { ROLE_DENIED_MESSAGE } from "@/lib/permissions";
import { useToast } from "@/hooks/use-toast";

interface SettingsFormProps {
  settings: Settings;
  readOnly?: boolean;
}

type FormValues = {
  appName: string;
  defaultGeography: string;
  defaultTimezone: string;
  defaultDateFormat: string;
  rssRequestDelayMs?: number;
  rssFallbackThreshold?: number;
  dateWindowDays?: number;
  requestTimeoutSeconds?: number;
  maxResults?: number;
  retryCount?: number;
  backoffIntervalMs?: number;
  allowedFileTypes?: string;
  maxDownloadMb?: number;
  downloadTimeoutSeconds?: number;
  maxExtractedTextLength?: number;
  defaultConfidenceThreshold?: number;
  autoSendLowConfidence?: boolean;
};

const NUMERIC_FIELDS: (keyof FormValues)[] = [
  "rssRequestDelayMs",
  "rssFallbackThreshold",
  "dateWindowDays",
  "requestTimeoutSeconds",
  "maxResults",
  "retryCount",
  "backoffIntervalMs",
  "maxDownloadMb",
  "downloadTimeoutSeconds",
  "maxExtractedTextLength",
  "defaultConfidenceThreshold",
];

export function SettingsForm({ settings, readOnly = false }: SettingsFormProps) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const update = useUpdateSettings();

  const defaults: FormValues = {
    appName: settings.appName,
    defaultGeography: settings.defaultGeography,
    defaultTimezone: settings.defaultTimezone,
    defaultDateFormat: settings.defaultDateFormat,
    rssRequestDelayMs: settings.rssRequestDelayMs,
    rssFallbackThreshold: settings.rssFallbackThreshold,
    dateWindowDays: settings.dateWindowDays,
    requestTimeoutSeconds: settings.requestTimeoutSeconds,
    maxResults: settings.maxResults,
    retryCount: settings.retryCount,
    backoffIntervalMs: settings.backoffIntervalMs,
    allowedFileTypes: (settings.allowedFileTypes ?? []).join(", "),
    maxDownloadMb: settings.maxDownloadMb,
    downloadTimeoutSeconds: settings.downloadTimeoutSeconds,
    maxExtractedTextLength: settings.maxExtractedTextLength,
    defaultConfidenceThreshold: settings.defaultConfidenceThreshold,
    autoSendLowConfidence: settings.autoSendLowConfidence,
  };

  const { register, handleSubmit, reset, watch, setValue, formState } = useForm<FormValues>({
    defaultValues: defaults,
  });
  const [autoSend, setAutoSend] = useState<boolean>(!!settings.autoSendLowConfidence);

  const onSubmit = (values: FormValues) => {
    const payload: SettingsUpdate = {
      appName: values.appName,
      defaultGeography: values.defaultGeography,
      defaultTimezone: values.defaultTimezone,
      defaultDateFormat: values.defaultDateFormat,
      autoSendLowConfidence: autoSend,
    };
    for (const f of NUMERIC_FIELDS) {
      const raw = values[f];
      if (raw !== undefined && raw !== null && `${raw}` !== "") {
        (payload as Record<string, unknown>)[f] = Number(raw);
      }
    }
    const fileTypes = (values.allowedFileTypes ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    payload.allowedFileTypes = fileTypes;

    update.mutate(
      { data: payload },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetSettingsQueryKey() });
          toast({ title: "Settings saved", description: "Configuration updated successfully." });
        },
        onError: () => {
          toast({ title: "Save failed", description: "Could not update settings.", variant: "destructive" });
        },
      },
    );
  };

  const num = (name: keyof FormValues, label: string, step?: string) => (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Input
        type="number"
        step={step}
        disabled={readOnly}
        {...register(name, { valueAsNumber: false })}
      />
    </div>
  );

  const text = (name: keyof FormValues, label: string) => (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Input type="text" disabled={readOnly} {...register(name)} />
    </div>
  );

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <Card className="border-border/50">
        <CardHeader className="border-b pb-4">
          <CardTitle className="text-base">General</CardTitle>
          <CardDescription>Application identity and locale defaults.</CardDescription>
        </CardHeader>
        <CardContent className="pt-4 grid gap-4 sm:grid-cols-2">
          {text("appName", "Application name")}
          {text("defaultGeography", "Default geography")}
          {text("defaultTimezone", "Default timezone")}
          {text("defaultDateFormat", "Default date format")}
        </CardContent>
      </Card>

      <Card className="border-border/50">
        <CardHeader className="border-b pb-4">
          <CardTitle className="text-base">RSS & Throttling</CardTitle>
          <CardDescription>Discovery request pacing and retry behavior.</CardDescription>
        </CardHeader>
        <CardContent className="pt-4 grid gap-4 sm:grid-cols-2">
          {num("rssRequestDelayMs", "RSS request delay (ms)")}
          {num("rssFallbackThreshold", "RSS fallback threshold")}
          {num("dateWindowDays", "Date window (days)")}
          {num("requestTimeoutSeconds", "Request timeout (s)")}
          {num("maxResults", "Max results")}
          {num("retryCount", "Retry count")}
          {num("backoffIntervalMs", "Backoff interval (ms)")}
        </CardContent>
      </Card>

      <Card className="border-border/50">
        <CardHeader className="border-b pb-4">
          <CardTitle className="text-base">Download Limits</CardTitle>
          <CardDescription>Constraints applied when fetching source files.</CardDescription>
        </CardHeader>
        <CardContent className="pt-4 grid gap-4 sm:grid-cols-2">
          {text("allowedFileTypes", "Allowed file types (comma separated)")}
          {num("maxDownloadMb", "Max download (MB)")}
          {num("downloadTimeoutSeconds", "Download timeout (s)")}
        </CardContent>
      </Card>

      <Card className="border-border/50">
        <CardHeader className="border-b pb-4">
          <CardTitle className="text-base">Extraction</CardTitle>
          <CardDescription>Text extraction and confidence thresholds.</CardDescription>
        </CardHeader>
        <CardContent className="pt-4 grid gap-4 sm:grid-cols-2">
          {num("maxExtractedTextLength", "Max extracted text length")}
          {num("defaultConfidenceThreshold", "Default confidence threshold", "0.01")}
          <div className="space-y-1.5 flex items-center justify-between sm:col-span-2 rounded-md border border-border/50 p-3">
            <div>
              <Label className="text-sm">Auto-send low confidence to review</Label>
              <p className="text-xs text-muted-foreground">Route items below the threshold straight to the review queue.</p>
            </div>
            <Switch checked={autoSend} disabled={readOnly} onCheckedChange={setAutoSend} />
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-end gap-3">
        {formState.isDirty && !readOnly && (
          <Button type="button" variant="ghost" onClick={() => { reset(defaults); setAutoSend(!!settings.autoSendLowConfidence); }}>
            Reset
          </Button>
        )}
        {readOnly ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <span tabIndex={0}>
                <Button type="submit" disabled>
                  <Save className="mr-2 h-4 w-4" /> Save changes
                </Button>
              </span>
            </TooltipTrigger>
            <TooltipContent>{ROLE_DENIED_MESSAGE.canEditSettings}</TooltipContent>
          </Tooltip>
        ) : (
          <Button type="submit" disabled={update.isPending}>
            {update.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Save changes
          </Button>
        )}
      </div>
    </form>
  );
}
