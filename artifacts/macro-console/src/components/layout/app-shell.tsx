import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { useGetCurrentUser, useLogout, useGetHealth, useGetSettings } from "@workspace/api-client-react";
import { LogOut, LayoutDashboard, Activity, Database, Search, Play, FileText, CheckSquare, AlertTriangle, Archive, History, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function AppShell({ children }: { children: ReactNode }) {
  const { data: user, isLoading: isUserLoading } = useGetCurrentUser();
  const { data: health } = useGetHealth();
  const { data: settings } = useGetSettings();
  const logout = useLogout();
  const [location] = useLocation();

  const isDemo = settings?.mode === 'demo' || health?.mode === 'demo';

  const navItems = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/indicators", label: "Indicators", icon: Activity },
    { href: "/sources", label: "Sources", icon: Database },
    { href: "/queries", label: "Query Studio", icon: Search },
    { href: "/runs", label: "Ingestion Runs", icon: Play },
    { href: "/content", label: "Content Library", icon: FileText },
    { href: "/review", label: "Review Queue", icon: CheckSquare },
    { href: "/exceptions", label: "Exceptions", icon: AlertTriangle },
    { href: "/published", label: "Published Data", icon: Archive },
    { href: "/audit", label: "Audit Logs", icon: History },
    { href: "/settings", label: "Settings", icon: Settings },
  ];

  return (
    <div className="flex min-h-screen w-full flex-col md:flex-row bg-background text-foreground">
      <aside className="w-full md:w-64 border-r border-border bg-card flex flex-col flex-shrink-0">
        <div className="h-14 flex items-center px-4 border-b border-border">
          <div className="font-bold text-lg text-primary tracking-tight">Macro Console</div>
          {isDemo && (
            <span className="ml-2 text-[10px] uppercase font-bold bg-primary/20 text-primary px-2 py-0.5 rounded-sm tracking-wider">
              DEMO
            </span>
          )}
        </div>
        <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-1">
          {navItems.map((item) => {
            const isActive = location === item.href;
            return (
              <Link key={item.href} href={item.href} className={`flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md transition-colors ${isActive ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:text-foreground hover:bg-muted'}`}>
                <item.icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="p-4 border-t border-border mt-auto">
          {isUserLoading ? (
            <div className="flex items-center gap-3">
              <Skeleton className="h-8 w-8 rounded-full bg-muted" />
              <div className="space-y-1">
                <Skeleton className="h-3 w-20 bg-muted" />
                <Skeleton className="h-2 w-16 bg-muted" />
              </div>
            </div>
          ) : user ? (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 overflow-hidden">
                <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-xs uppercase flex-shrink-0">
                  {user.username.charAt(0)}
                </div>
                <div className="overflow-hidden">
                  <div className="text-sm font-medium truncate">{user.fullName}</div>
                  <div className="text-xs text-muted-foreground capitalize tracking-wider">{user.role}</div>
                </div>
              </div>
              <Button variant="ghost" size="icon" onClick={() => logout.mutate(undefined, { onSuccess: () => window.location.href = '/login' })} className="text-muted-foreground hover:text-foreground flex-shrink-0" title="Logout">
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          ) : null}
        </div>
      </aside>
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden bg-background">
        {children}
      </main>
    </div>
  );
}
