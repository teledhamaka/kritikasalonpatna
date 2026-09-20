"use client";

import { Heart, Bookmark, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { trackEngagement } from "@/lib/analytics";

export type EngagementContentType = "service" | "blog" | "category";

interface BeautyEngagementProps {
  contentType: EngagementContentType;
  contentId: string;
  /** Human-readable name, used for aria-labels and as the default share title. */
  title?: string;
  /** Overrides `title` for the native share sheet. */
  shareTitle?: string;
  /** Optional body text for the native share sheet. */
  shareText?: string;
  /** Absolute URL to share. Defaults to the current page. */
  url?: string;

  /** Placeholders shown until the live state has loaded. */
  initialLikeCount?: number;
  initialSaveCount?: number;
  initialLiked?: boolean;
  initialSaved?: boolean;

  compact?: boolean;
}

interface EngagementState {
  counts?: { like?: number; save?: number; share?: number };
  liked?: boolean;
  saved?: boolean;
}

export default function BeautyEngagement({
  contentType,
  contentId,
  title,
  shareTitle,
  shareText,
  url,
  initialLikeCount = 0,
  initialSaveCount = 0,
  initialLiked = false,
  initialSaved = false,
  compact = false,
}: BeautyEngagementProps) {
  const [liked, setLiked] = useState(initialLiked);
  const [saved, setSaved] = useState(initialSaved);
  const [likeCount, setLikeCount] = useState(initialLikeCount);
  const [saveCount, setSaveCount] = useState(initialSaveCount);
  const [shareCount, setShareCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [shareStatus, setShareStatus] = useState("");
  const busyRef = useRef(false);

  const label = title || shareTitle || "this page";
  const nativeShareTitle =
    shareTitle || title || "Kritika Ladies Beauty Parlour";

  // Load the real counts and this visitor's own like/save state. The server
  // is the source of truth; props are only placeholders.
  //
  // We use a local `cancelled` flag instead of AbortController on purpose:
  // aborting a fetch rejects the promise with an AbortError, which Next.js's
  // dev overlay reports as an unhandledRejection even when the rejection is
  // caught. A flag is silent and behaves identically from the user's side.
  useEffect(() => {
    let cancelled = false;
    const query = new URLSearchParams({ contentType, contentId });

    fetch(`/api/engagement?${query.toString()}`, { cache: "no-store" })
      .then((res) =>
        res.ok ? (res.json() as Promise<EngagementState>) : null,
      )
      .then((data) => {
        // Component unmounted, request failed, or the visitor already acted —
        // keep whatever the client-side state is.
        if (cancelled || !data || busyRef.current) return;
        setLikeCount(Number(data.counts?.like) || 0);
        setSaveCount(Number(data.counts?.save) || 0);
        setLiked(Boolean(data.liked));
        setSaved(Boolean(data.saved));
        setShareCount(Number(data.counts?.share) || 0);
      })
      .catch(() => {
        /* Keep placeholders if the request fails. */
      });

    return () => {
      cancelled = true;
    };
  }, [contentType, contentId]);

  const toggleEngagement = async (action: "like" | "save") => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);

    const wasActive = action === "like" ? liked : saved;
    const previousCount = action === "like" ? likeCount : saveCount;
    const optimisticCount = Math.max(0, previousCount + (wasActive ? -1 : 1));

    if (action === "like") {
      setLiked(!wasActive);
      setLikeCount(optimisticCount);
    } else {
      setSaved(!wasActive);
      setSaveCount(optimisticCount);
    }

    try {
      const response = await fetch("/api/engagement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentType,
          contentId,
          action,
          enabled: !wasActive,
        }),
      });

      const data = (await response.json().catch(() => null)) as
        | (EngagementState & { error?: string })
        | null;

      if (!response.ok || !data) {
        throw new Error(data?.error || "Engagement update failed");
      }

      // API contract: { success, counts: { like, save }, liked, saved }
      setLikeCount(Number(data.counts?.like) || 0);
      setSaveCount(Number(data.counts?.save) || 0);
      setLiked(Boolean(data.liked));
      setSaved(Boolean(data.saved));

      trackEngagement(action, contentType, contentId);
    } catch {
      if (action === "like") {
        setLiked(wasActive);
        setLikeCount(previousCount);
      } else {
        setSaved(wasActive);
        setSaveCount(previousCount);
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const flashStatus = (message: string) => {
    setShareStatus(message);
    window.setTimeout(() => setShareStatus(""), 2000);
  };

  const handleShare = async () => {
    const shareUrl = url || window.location.href;

    try {
      if (navigator.share) {
        await navigator.share({
          title: nativeShareTitle,
          ...(shareText ? { text: shareText } : {}),
          url: shareUrl,
        });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        flashStatus("Link copied");
      }

      try {
        const response = await fetch("/api/engagement/share", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contentType, contentId }),
          keepalive: true,
        });
        const data = await response.json().catch(() => null);
        if (response.ok) setShareCount(Number(data?.shareCount) || 0);
      } catch {
        // GA4 still records the interaction even if the server counter is unavailable.
      }
      trackEngagement("share", contentType, contentId);
    } catch (error) {
      // AbortError = the visitor closed the native share sheet. Anything else
      // (e.g. clipboard blocked on an insecure page) is worth telling them.
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        flashStatus("Couldn't copy the link");
      }
    }
  };

  return (
    <div className={`flex items-center ${compact ? "gap-2" : "gap-3"}`}>
      <button
        type="button"
        onClick={() => toggleEngagement("like")}
        disabled={busy}
        aria-label={liked ? `Unlike ${label}` : `Like ${label}`}
        aria-pressed={liked}
        className="inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-sm transition-colors hover:bg-rose-50"
      >
        <Heart className="w-4 h-4" fill={liked ? "currentColor" : "none"} />
        {likeCount > 0 ? likeCount : "Like"}
      </button>

      <button
        type="button"
        onClick={() => toggleEngagement("save")}
        disabled={busy}
        aria-label={
          saved ? `Remove ${label} from saved items` : `Save ${label}`
        }
        aria-pressed={saved}
        className="inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-sm transition-colors hover:bg-purple-50"
      >
        <Bookmark
          className="w-4 h-4"
          fill={saved ? "currentColor" : "none"}
        />
        {saveCount > 0 ? saveCount : "Save"}
      </button>

      <button
        type="button"
        onClick={handleShare}
        className="inline-flex items-center gap-1.5 rounded-full bg-pink-600 text-white px-4 py-2 text-sm font-semibold hover:bg-pink-700 transition-colors"
      >
        <Share2 className="w-4 h-4" />
        Share{shareCount > 0 ? ` ${shareCount}` : ""}
      </button>

      {shareStatus && (
        <span className="text-xs text-green-600" role="status">
          {shareStatus}
        </span>
      )}
    </div>
  );
}