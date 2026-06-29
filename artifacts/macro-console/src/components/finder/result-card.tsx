import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Download,
  ExternalLink,
  ShieldCheck,
  ShieldAlert,
  Loader2,
} from "lucide-react";
import type { SearchResultDoc } from "@workspace/api-client-react";

export function ResultCard({
  result,
  onDownload,
  downloading,
}: {
  result: SearchResultDoc;
  onDownload: (r: SearchResultDoc) => void;
  downloading: boolean;
}) {
  return (
    <Card className="overflow-hidden">
      <CardContent className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <a
              href={result.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-medium leading-snug hover:underline"
            >
              <span className="break-words">{result.title}</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            </a>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
              <span>{result.source}</span>
              {result.domain && (
                <>
                  <span aria-hidden>·</span>
                  <span className="font-mono">{result.domain}</span>
                </>
              )}
              {result.publicationDate && (
                <>
                  <span aria-hidden>·</span>
                  <span>{result.publicationDate}</span>
                </>
              )}
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            {result.trusted ? (
              <Badge className="gap-1 bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/15">
                <ShieldCheck className="h-3 w-3" /> Trusted
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="gap-1 border-amber-500/40 text-amber-400"
              >
                <ShieldAlert className="h-3 w-3" /> Unverified
              </Badge>
            )}
            {result.fileType && (
              <Badge variant="secondary" className="uppercase">
                {result.fileType}
              </Badge>
            )}
          </div>
        </div>

        {result.snippet && (
          <p className="text-sm leading-relaxed text-muted-foreground">
            {result.snippet}
          </p>
        )}

        {result.isDocument && (
          <div className="flex justify-end">
            <Button
              size="sm"
              variant="secondary"
              disabled={downloading}
              onClick={() => onDownload(result)}
            >
              {downloading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              Download
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
