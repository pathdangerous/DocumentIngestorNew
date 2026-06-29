import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowRight, Loader2 } from "lucide-react";
import { statusClasses } from "@/lib/format";
import { Badge } from "@/components/ui/badge";

interface StatCardProps {
  title: string;
  value?: string | number;
  loading?: boolean;
  href?: string;
  status?: string | null;
  subtitle?: string;
}

export function StatCard({ title, value, loading, href, status, subtitle }: StatCardProps) {
  const content = (
    <Card className="hover:border-primary/50 transition-colors bg-card/50 backdrop-blur">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        {status && (
          <Badge variant="outline" className={statusClasses(status)}>
            {status}
          </Badge>
        )}
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="h-8 flex items-center">
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <div className="text-2xl font-bold tracking-tight">{value ?? "—"}</div>
            {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
          </div>
        )}
      </CardContent>
    </Card>
  );

  if (href) {
    return (
      <Link href={href} className="block group">
        {content}
      </Link>
    );
  }

  return content;
}
