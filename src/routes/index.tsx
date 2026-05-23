import { createFileRoute, useRouter } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Search, Download, RefreshCw, Heart, Users, CheckCircle2, XCircle, HelpCircle, Mail } from "lucide-react";
import { getGuests, type Guest } from "@/lib/guests.functions";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const guestsQuery = queryOptions({
  queryKey: ["guests"],
  queryFn: () => getGuests(),
  staleTime: 30_000,
});

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Wedding RSVPs — Guest List" },
      { name: "description", content: "Live RSVP guest list for the wedding." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(guestsQuery),
  component: GuestList,
  errorComponent: ({ error, reset }) => (
    <div className="min-h-screen flex items-center justify-center p-6 text-center">
      <div className="max-w-md">
        <h1 className="text-3xl mb-2">Couldn't load the guest list</h1>
        <p className="text-muted-foreground text-sm mb-4">{error.message}</p>
        <Button onClick={reset}>Try again</Button>
      </div>
    </div>
  ),
});

type Filter = "all" | "yes" | "no" | "maybe";

function normalize(a: string): Filter | "other" {
  const v = a.trim().toLowerCase();
  if (["yes", "y", "attending", "true"].includes(v)) return "yes";
  if (["no", "n", "not attending", "false"].includes(v)) return "no";
  if (["maybe", "tentative", "pending"].includes(v)) return "maybe";
  return "other";
}

function GuestList() {
  const { data } = useSuspenseQuery(guestsQuery);
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const guests = data.guests;

  const stats = useMemo(() => {
    let yes = 0, no = 0, maybe = 0, totalPeople = 0;
    for (const g of guests) {
      const s = normalize(g.attending);
      if (s === "yes") {
        yes++;
        totalPeople += parseInt(g.numberOfGuests, 10) || 1;
      } else if (s === "no") no++;
      else maybe++;
    }
    return { total: guests.length, yes, no, maybe, totalPeople };
  }, [guests]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return guests.filter((g) => {
      if (filter !== "all" && normalize(g.attending) !== filter) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        g.email.toLowerCase().includes(q) ||
        g.message.toLowerCase().includes(q) ||
        g.eventsAttending.toLowerCase().includes(q)
      );
    });
  }, [guests, query, filter]);

  function exportCsv() {
    const headers = ["RSVP Time", "Name", "Email", "Attending", "Guests", "Events", "Message"];
    const rows = filtered.map((g) => [
      g.rsvpTime, g.name, g.email, g.attending, g.numberOfGuests, g.eventsAttending, g.message,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `wedding-rsvps-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-border/60 backdrop-blur-sm bg-background/60 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <Heart className="h-5 w-5 text-accent fill-accent" />
            <div>
              <h1 className="text-2xl md:text-3xl leading-none">Wedding RSVPs</h1>
              <p className="text-xs text-muted-foreground mt-1 tracking-wide uppercase">
                Live guest list · Updated {new Date(data.fetchedAt).toLocaleTimeString()}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => router.invalidate()}>
              <RefreshCw className="h-4 w-4 mr-1.5" /> Refresh
            </Button>
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="h-4 w-4 mr-1.5" /> CSV
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-10">
        <section className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
          <StatCard icon={<Users className="h-4 w-4" />} label="Total RSVPs" value={stats.total} />
          <StatCard icon={<CheckCircle2 className="h-4 w-4 text-emerald-700" />} label="Attending" value={stats.yes} sub={`${stats.totalPeople} ppl`} />
          <StatCard icon={<HelpCircle className="h-4 w-4 text-amber-700" />} label="Maybe" value={stats.maybe} />
          <StatCard icon={<XCircle className="h-4 w-4 text-rose-700" />} label="Not Attending" value={stats.no} />
        </section>

        <section className="flex flex-col md:flex-row gap-3 mb-6">
          <div className="relative flex-1">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by name, email, message…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9 bg-card"
            />
          </div>
          <div className="flex gap-1.5 bg-card border rounded-md p-1">
            {(["all", "yes", "maybe", "no"] as Filter[]).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 text-sm rounded transition-colors capitalize ${
                  filter === f
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {f === "all" ? "All" : f === "yes" ? "Yes" : f === "no" ? "No" : "Maybe"}
              </button>
            ))}
          </div>
        </section>

        {filtered.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground">
            <Heart className="h-8 w-8 mx-auto mb-3 opacity-40" />
            <p className="text-lg font-serif">No guests match your filters yet.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {filtered.map((g, i) => (
              <GuestRow key={`${g.email}-${i}`} guest={g} />
            ))}
          </ul>
        )}

        <p className="text-center text-xs text-muted-foreground mt-12">
          Showing {filtered.length} of {guests.length} responses
        </p>
      </main>
    </div>
  );
}

function StatCard({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: number; sub?: string }) {
  return (
    <div className="bg-card border rounded-lg p-4">
      <div className="flex items-center gap-2 text-xs text-muted-foreground uppercase tracking-wider">
        {icon}
        {label}
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="text-3xl font-serif font-medium">{value}</span>
        {sub && <span className="text-xs text-muted-foreground">{sub}</span>}
      </div>
    </div>
  );
}

function GuestRow({ guest }: { guest: Guest }) {
  const status = normalize(guest.attending);
  const variant =
    status === "yes" ? "bg-emerald-50 text-emerald-800 border-emerald-200"
    : status === "no" ? "bg-rose-50 text-rose-800 border-rose-200"
    : status === "maybe" ? "bg-amber-50 text-amber-800 border-amber-200"
    : "bg-muted text-muted-foreground";

  return (
    <li className="bg-card border rounded-lg p-4 md:p-5 hover:border-accent/60 transition-colors">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-xl md:text-2xl">{guest.name || "Anonymous"}</h3>
            <Badge variant="outline" className={`${variant} border capitalize`}>
              {guest.attending || "unknown"}
            </Badge>
            {guest.numberOfGuests && parseInt(guest.numberOfGuests, 10) > 0 && (
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Users className="h-3 w-3" /> {guest.numberOfGuests}
              </span>
            )}
          </div>
          {guest.email && (
            <a href={`mailto:${guest.email}`} className="text-sm text-muted-foreground hover:text-accent inline-flex items-center gap-1.5 mt-1">
              <Mail className="h-3 w-3" /> {guest.email}
            </a>
          )}
          {guest.eventsAttending && (
            <p className="text-sm mt-2">
              <span className="text-muted-foreground">Events: </span>
              <span className="capitalize">{guest.eventsAttending}</span>
            </p>
          )}
          {guest.message && (
            <blockquote className="mt-3 pl-3 border-l-2 border-accent/60 text-sm italic text-foreground/80 font-serif text-base">
              "{guest.message}"
            </blockquote>
          )}
        </div>
        <time className="text-xs text-muted-foreground whitespace-nowrap">
          {guest.rsvpTime}
        </time>
      </div>
    </li>
  );
}
