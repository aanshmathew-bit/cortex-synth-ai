import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Brain, Sparkles, Zap } from "lucide-react";
import { useEffect, useState } from "react";

import amexLogo from "@/assets/amex-logo.png.asset.json";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AMex — Your Universal AI Assistant" },
      {
        name: "description",
        content:
          "AMex is a mobile-first AI super-assistant: quick answers, deep reasoning and creative writing, with history synced to your account.",
      },
      { property: "og:title", content: "AMex — Your Universal AI Assistant" },
      {
        property: "og:description",
        content:
          "Quick answers, structured deep analysis and creative work — installable, and synced across devices.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const FEATURES = [
  { icon: Zap, title: "Quick", body: "Straight answers for everyday questions and fast facts." },
  { icon: Brain, title: "Deep", body: "Structured, step-by-step reasoning for hard problems." },
  { icon: Sparkles, title: "Creative", body: "Drafting, brainstorming and writing that sounds human." },
];

function Landing() {
  const navigate = useNavigate();
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let cancelled = false;
    supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      if (data.session) {
        setSignedIn(true);
        navigate({ to: "/chat", replace: true });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  return (
    <div className="relative min-h-[100dvh] overflow-hidden bg-background text-foreground">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 size-[38rem] -translate-x-1/2 rounded-full bg-primary/20 blur-[150px]"
      />

      <header className="relative flex items-center justify-between px-4 pb-4 pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="flex items-center gap-2.5">
          <img src={amexLogo.url} alt="AMex logo" width={32} height={32} className="size-8" />
          <span className="font-heading text-sm font-semibold tracking-tight">AMex</span>
        </div>
        <Link
          to={signedIn ? "/chat" : "/auth"}
          className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-transform active:scale-[0.98]"
        >
          {signedIn ? "Open chat" : "Sign in"}
        </Link>
      </header>

      <main className="relative mx-auto w-full max-w-xl px-4 pb-16 pt-10">
        <h1 className="font-heading text-4xl font-semibold leading-tight tracking-tight">
          Ask anything.
          <br />
          <span className="text-primary">Get the right depth back.</span>
        </h1>
        <p className="mt-4 text-base text-muted-foreground">
          AMex is your universal AI assistant — quick answers, deep analysis and creative work in
          one installable app, with every conversation saved to your account.
        </p>

        <Link
          to="/auth"
          className="mt-7 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-transform active:scale-[0.98]"
        >
          Get started free
          <ArrowRight className="size-4" />
        </Link>

        <div className="mt-10 grid gap-3">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <div
              key={title}
              className="rounded-2xl border border-white/10 bg-card/70 p-4 backdrop-blur-xl"
            >
              <div className="flex items-center gap-2.5">
                <span className="grid size-8 place-items-center rounded-xl bg-primary/15 text-primary">
                  <Icon className="size-4" />
                </span>
                <h2 className="font-heading text-sm font-semibold">{title}</h2>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
