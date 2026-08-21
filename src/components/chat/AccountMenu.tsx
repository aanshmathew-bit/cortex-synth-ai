import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { LogOut, Settings2, X } from "lucide-react";
import { useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { upsertProfile, type Profile } from "@/lib/chat-data";
import { cn } from "@/lib/utils";

interface AccountMenuProps {
  email: string;
  profile: Profile | null;
  onProfileChange: (profile: Profile) => void;
}

export function AccountMenu({ email, profile, onProfileChange }: AccountMenuProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [displayName, setDisplayName] = useState(profile?.display_name ?? "");
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const name = profile?.display_name?.trim() || email.split("@")[0] || "Account";
  const initial = name.charAt(0).toUpperCase();

  const handleSignOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!profile) return;
    setSaving(true);
    setError(null);
    try {
      const patch = {
        display_name: displayName.trim() || null,
        avatar_url: avatarUrl.trim() || null,
      };
      await upsertProfile(profile.id, patch);
      onProfileChange({ ...profile, ...patch });
      setOpen(false);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="border-t border-sidebar-border p-3">
      <div className="flex items-center gap-2.5 rounded-xl bg-sidebar-accent/50 px-2.5 py-2">
        {profile?.avatar_url ? (
          <img
            src={profile.avatar_url}
            alt=""
            className="size-8 shrink-0 rounded-full object-cover"
          />
        ) : (
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
            {initial}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-foreground">{name}</p>
          <p className="truncate text-xs text-muted-foreground">{email}</p>
        </div>
        <button
          type="button"
          aria-label="Edit profile"
          onClick={() => {
            setDisplayName(profile?.display_name ?? "");
            setAvatarUrl(profile?.avatar_url ?? "");
            setOpen(true);
          }}
          className="rounded-md p-1.5 text-muted-foreground hover:text-foreground"
        >
          <Settings2 className="size-4" />
        </button>
        <button
          type="button"
          aria-label="Sign out"
          onClick={handleSignOut}
          className="rounded-md p-1.5 text-muted-foreground hover:text-destructive"
        >
          <LogOut className="size-4" />
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSave}
            className="w-full max-w-sm rounded-3xl border border-white/10 bg-card/80 p-5 shadow-2xl shadow-black/60 backdrop-blur-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-heading text-base font-semibold">Your profile</h2>
                <p className="mt-1 text-xs text-muted-foreground">{email}</p>
              </div>
              <button
                type="button"
                aria-label="Close profile"
                onClick={() => setOpen(false)}
                className="rounded-full p-1.5 text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            <label className="mt-4 block text-xs font-medium text-muted-foreground">
              Display name
              <input
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                placeholder="Your name"
                className="mt-1.5 w-full rounded-xl border border-border bg-secondary/40 px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary"
              />
            </label>
            <label className="mt-3 block text-xs font-medium text-muted-foreground">
              Avatar image URL
              <input
                value={avatarUrl}
                onChange={(event) => setAvatarUrl(event.target.value)}
                placeholder="https://…"
                className="mt-1.5 w-full rounded-xl border border-border bg-secondary/40 px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary"
              />
            </label>

            {error && (
              <p role="alert" className="mt-3 text-sm text-destructive">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className={cn(
                "mt-5 w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-transform active:scale-[0.98]",
                saving && "opacity-60",
              )}
            >
              Save changes
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
