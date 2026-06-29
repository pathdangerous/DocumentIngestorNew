import { useGetDashboardSummary, useGetDashboardTrends, useGetDashboardActivity } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Activity, Database, CheckSquare, AlertTriangle, Play } from "lucide-react";
import { LineChart, Line, AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, PieChart, Pie, Cell } from "recharts";
import { StatCard } from "@/components/dashboard/stat-card";
import { ActivityFeed } from "@/components/dashboard/activity-feed";
import { formatDateTime } from "@/lib/format";

const COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
];

export default function Dashboard() {
  const { data: summary, isLoading: loadingSummary } = useGetDashboardSummary();
  const { data: trends, isLoading: loadingTrends } = useGetDashboardTrends();
  const { data: activity, isLoading: loadingActivity } = useGetDashboardActivity();

  if (loadingSummary || loadingTrends || loadingActivity) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="flex flex-col items-center gap-4 text-muted-foreground">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm font-medium animate-pulse">Loading console metrics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-8 max-w-[1600px] mx-auto">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">System Console</h1>
        <p className="text-muted-foreground text-sm">Real-time ingestion and operations overview.</p>
      </div>
      
      {/* KPI Stats */}
      <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-6">
        <StatCard 
          title="Active Indicators" 
          value={summary?.activeIndicators} 
          href="/indicators" 
        />
        <StatCard 
          title="Active Sources" 
          value={summary?.activeSources} 
          href="/sources" 
        />
        <StatCard 
          title="Published Records" 
          value={summary?.publishedRecords} 
          href="/published" 
        />
        <StatCard 
          title="Items (24h)" 
          value={(summary?.articlesLast24h || 0) + (summary?.documentsLast24h || 0)} 
          href="/content" 
        />
        <StatCard 
          title="Awaiting Review" 
          value={summary?.awaitingReview} 
          href="/review" 
          status={summary?.awaitingReview && summary.awaitingReview > 0 ? "warning" : "neutral"}
        />
        <StatCard 
          title="Open Exceptions" 
          value={summary?.openExceptions} 
          href="/exceptions" 
          status={summary?.openExceptions && summary.openExceptions > 0 ? "danger" : "neutral"}
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Trends */}
        <Card className="lg:col-span-2 border-border/50 shadow-lg">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-lg font-medium flex items-center gap-2">
              <Activity className="h-4 w-4 text-primary" />
              Ingestion Volume (30 Days)
            </CardTitle>
          </CardHeader>
          <CardContent className="h-[350px] pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trends?.itemsByDay || []} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis 
                  dataKey="date" 
                  stroke="hsl(var(--muted-foreground))" 
                  fontSize={12} 
                  tickLine={false} 
                  axisLine={false} 
                  tickFormatter={(val) => new Date(val).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                />
                <YAxis 
                  stroke="hsl(var(--muted-foreground))" 
                  fontSize={12} 
                  tickLine={false} 
                  axisLine={false} 
                  tickFormatter={(val) => val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}
                />
                <Tooltip 
                  contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }}
                  labelFormatter={(val) => new Date(val).toLocaleDateString()}
                />
                <Area type="monotone" dataKey="count" stroke="hsl(var(--primary))" strokeWidth={2} fillOpacity={1} fill="url(#colorCount)" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Activity Feed */}
        <Card className="border-border/50 shadow-lg flex flex-col">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg font-medium flex items-center gap-2">
              <Play className="h-4 w-4 text-primary" />
              Live Activity
            </CardTitle>
          </CardHeader>
          <CardContent className="flex-1 px-4 pb-4">
            <Tabs defaultValue="runs" className="w-full h-full flex flex-col">
              <TabsList className="grid w-full grid-cols-4 mb-4">
                <TabsTrigger value="runs">Runs</TabsTrigger>
                <TabsTrigger value="content">Content</TabsTrigger>
                <TabsTrigger value="reviews">Reviews</TabsTrigger>
                <TabsTrigger value="exceptions">Alerts</TabsTrigger>
              </TabsList>
              <div className="flex-1 relative">
                <TabsContent value="runs" className="m-0 absolute inset-0">
                  <ActivityFeed items={activity?.recentRuns || []} emptyMessage="No recent runs." />
                </TabsContent>
                <TabsContent value="content" className="m-0 absolute inset-0">
                  <ActivityFeed items={activity?.recentContent || []} emptyMessage="No recent content." />
                </TabsContent>
                <TabsContent value="reviews" className="m-0 absolute inset-0">
                  <ActivityFeed items={activity?.recentReviews || []} emptyMessage="No recent reviews." />
                </TabsContent>
                <TabsContent value="exceptions" className="m-0 absolute inset-0">
                  <ActivityFeed items={activity?.recentExceptions || []} emptyMessage="No recent exceptions." />
                </TabsContent>
              </div>
            </Tabs>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Source Types */}
        <Card className="border-border/50">
          <CardHeader>
            <CardTitle className="text-base">Content by Source Type</CardTitle>
          </CardHeader>
          <CardContent className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={trends?.itemsBySourceType || []}
                  dataKey="count"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={2}
                >
                  {(trends?.itemsBySourceType || []).map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))' }} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Channels */}
        <Card className="border-border/50">
          <CardHeader>
            <CardTitle className="text-base">Discovery Channels</CardTitle>
          </CardHeader>
          <CardContent className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trends?.channelUsage || []} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" />
                <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <YAxis dataKey="name" type="category" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))' }} cursor={{fill: 'hsl(var(--muted)/0.5)'}} />
                <Bar dataKey="count" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Indicators */}
        <Card className="border-border/50">
          <CardHeader>
            <CardTitle className="text-base">Top Indicators Volume</CardTitle>
          </CardHeader>
          <CardContent className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trends?.itemsByIndicator?.slice(0, 5) || []} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" />
                <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <YAxis dataKey="name" type="category" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))' }} cursor={{fill: 'hsl(var(--muted)/0.5)'}} />
                <Bar dataKey="count" fill="hsl(var(--chart-3))" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
