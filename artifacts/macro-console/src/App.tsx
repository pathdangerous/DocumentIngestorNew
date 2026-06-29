import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppShell } from "@/components/layout/app-shell";
import { useGetCurrentUser } from "@workspace/api-client-react";
import { Loader2 } from "lucide-react";
import { useEffect } from "react";

import Login from "@/pages/login";
import Dashboard from "@/pages/dashboard";
import Indicators from "@/pages/indicators";
import Sources from "@/pages/sources";
import Queries from "@/pages/queries";
import Runs from "@/pages/runs";
import Content from "@/pages/content";
import Review from "@/pages/review";
import Exceptions from "@/pages/exceptions";
import Published from "@/pages/published";
import Audit from "@/pages/audit";
import Settings from "@/pages/settings";

const queryClient = new QueryClient();

function ProtectedRoute({ component: Component, path }: { component: React.ElementType, path: string }) {
  const { data: user, isLoading, error } = useGetCurrentUser();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isLoading && (error || !user)) {
      setLocation("/login");
    }
  }, [isLoading, error, user, setLocation]);

  if (isLoading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background text-foreground">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) return null;

  return (
    <Route path={path}>
      <AppShell>
        <Component />
      </AppShell>
    </Route>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <ProtectedRoute path="/" component={Dashboard} />
      <ProtectedRoute path="/indicators" component={Indicators} />
      <ProtectedRoute path="/sources" component={Sources} />
      <ProtectedRoute path="/queries" component={Queries} />
      <ProtectedRoute path="/runs" component={Runs} />
      <ProtectedRoute path="/content" component={Content} />
      <ProtectedRoute path="/review" component={Review} />
      <ProtectedRoute path="/exceptions" component={Exceptions} />
      <ProtectedRoute path="/published" component={Published} />
      <ProtectedRoute path="/audit" component={Audit} />
      <ProtectedRoute path="/settings" component={Settings} />
      <Route>
        <div className="flex h-screen items-center justify-center">404 Not Found</div>
      </Route>
    </Switch>
  );
}

function App() {
  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
