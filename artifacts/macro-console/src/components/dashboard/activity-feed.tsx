import { ActivityItem } from "@workspace/api-client-react";
import { formatRelative, statusClasses } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";

interface ActivityFeedProps {
  items: ActivityItem[];
  emptyMessage: string;
}

export function ActivityFeed({ items, emptyMessage }: ActivityFeedProps) {
  if (items.length === 0) {
    return (
      <div className="flex h-[300px] items-center justify-center text-sm text-muted-foreground">
        {emptyMessage}
      </div>
    );
  }

  return (
    <ScrollArea className="h-[300px] pr-4">
      <div className="space-y-4">
        {items.map((item) => (
          <div key={item.id} className="flex flex-col gap-2 rounded-lg border border-border/50 bg-card/30 p-3 text-sm transition-colors hover:bg-card/50">
            <div className="flex items-start justify-between gap-4">
              <div className="font-medium text-foreground">{item.title}</div>
              {item.status && (
                <Badge variant="outline" className={`shrink-0 ${statusClasses(item.status)}`}>
                  {item.status}
                </Badge>
              )}
            </div>
            {item.subtitle && <div className="text-muted-foreground text-xs line-clamp-1">{item.subtitle}</div>}
            <div className="text-xs text-muted-foreground/70">{formatRelative(item.timestamp)}</div>
          </div>
        ))}
      </div>
    </ScrollArea>
  );
}
