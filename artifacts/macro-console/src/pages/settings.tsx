import { useGetSettings, useGetIntegrationStatus } from "@workspace/api-client-react";
import { Loader2, Server, Globe, Save } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { statusClasses } from "@/lib/format";
import { usePermissions, ROLE_DENIED_MESSAGE } from "@/lib/permissions";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { SettingsForm } from "@/components/settings/settings-form";

export default function Settings() {
  const { data: settings, isLoading: loadingSettings } = useGetSettings();
  const { data: integrations, isLoading: loadingIntegrations } = useGetIntegrationStatus();
  const { canEditSettings } = usePermissions();

  if (loadingSettings || loadingIntegrations) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-8 max-w-[1200px] mx-auto">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">System Settings</h1>
        <p className="text-muted-foreground">Configuration, ingestion throttling, and integration health.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <div className="md:col-span-2 space-y-6">
          <Card className="border-border/50">
            <CardHeader className="bg-muted/30 border-b pb-4">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-lg">Operating Mode</CardTitle>
                  <CardDescription className="mt-1">Current system state</CardDescription>
                </div>
                <Badge variant="outline" className={`px-3 py-1 text-sm uppercase font-bold tracking-wider ${settings?.mode === 'live' ? 'bg-rose-500/10 text-rose-500 border-rose-500/30' : 'bg-primary/10 text-primary border-primary/30'}`}>
                  {settings?.mode || 'Unknown'} MODE
                </Badge>
              </div>
            </CardHeader>
          </Card>

          {settings && <SettingsForm settings={settings} readOnly={!canEditSettings} />}
        </div>

        <div className="space-y-6">
          <Card className="border-border/50">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Globe className="h-4 w-4 text-primary" />
                Integration Health
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y">
                {integrations?.items?.map((int) => (
                  <div key={int.name} className="p-4 hover:bg-muted/30 transition-colors">
                    <div className="flex items-start justify-between mb-2">
                      <div className="font-medium text-sm">{int.name}</div>
                      <Badge variant="outline" className={`text-[10px] ${statusClasses(int.status)}`}>
                        {int.status}
                      </Badge>
                    </div>
                    {int.detail && <div className="text-xs text-muted-foreground">{int.detail}</div>}
                    <div className="mt-2 text-xs">
                      {int.configured ? (
                        <span className="text-emerald-500 flex items-center gap-1"><div className="w-1.5 h-1.5 rounded-full bg-emerald-500"/> Configured</span>
                      ) : (
                        <span className="text-muted-foreground flex items-center gap-1"><div className="w-1.5 h-1.5 rounded-full bg-muted-foreground"/> Not Configured</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
