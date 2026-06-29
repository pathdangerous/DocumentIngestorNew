import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Rss, FileSearch, Newspaper } from "lucide-react";

const METHODS = [
  {
    icon: FileSearch,
    title: "Google File Search via SerpAPI",
    badge: "Default · API key",
    body: "Runs a Google web search through SerpAPI using a precise query (site, filetype, and date operators). Best for locating downloadable documents — PDF, XLSX, CSV, DOCX — published directly by official sources. Requires a SerpAPI key.",
  },
  {
    icon: Rss,
    title: "Google News RSS",
    badge: "Free",
    body: "Queries the public Google News RSS feed. Free and requires no key. Returns recent news articles and coverage rather than source documents, so results link to news pages.",
  },
  {
    icon: Newspaper,
    title: "SerpAPI News Search",
    badge: "API key",
    body: "Uses SerpAPI's Google News engine for structured news results with sources and publication dates. Requires a SerpAPI key.",
  },
];

export function MethodGuide() {
  return (
    <Accordion type="single" collapsible className="w-full">
      <AccordionItem value="guide" className="border-none">
        <AccordionTrigger className="text-sm font-medium">
          How each search method works
        </AccordionTrigger>
        <AccordionContent>
          <div className="space-y-4 pt-1">
            {METHODS.map((m) => {
              const Icon = m.icon;
              return (
                <div key={m.title} className="flex gap-3">
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">{m.title}</span>
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
                        {m.badge}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {m.body}
                    </p>
                  </div>
                </div>
              );
            })}
            <p className="text-xs text-muted-foreground">
              No automatic fallback occurs between methods — the tool runs
              exactly the method you select.
            </p>
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
