"use client";

import { useEffect, useState } from "react";
import type { XPost } from "@/types/intel";

type Props = {
  post: XPost | null;
  onClose: () => void;
};

function ensureWidgetsScript(): void {
  if (typeof window === "undefined") {
    return;
  }

  if (window.twttr?.widgets) {
    window.twttr.widgets.load();
    return;
  }

  const existing = document.querySelector<HTMLScriptElement>('script[src="https://platform.twitter.com/widgets.js"]');
  if (!existing) {
    const script = document.createElement("script");
    script.src = "https://platform.twitter.com/widgets.js";
    script.async = true;
    script.charset = "utf-8";
    script.onload = () => {
      window.twttr?.widgets?.load();
    };
    document.body.appendChild(script);
  }
}

export function PostDrilldown(props: Props) {
  const [embedHtml, setEmbedHtml] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!props.post?.canonicalUrl) {
      return;
    }

    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsLoading(true);
    setError(null);

    const url = `https://publish.x.com/oembed?url=${encodeURIComponent(props.post.canonicalUrl)}`;

    fetch(url, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`oEmbed request failed: ${response.status}`);
        }
        return response.json() as Promise<{ html?: string }>;
      })
      .then((payload) => {
        if (cancelled) {
          return;
        }

        if (payload.html) {
          setEmbedHtml(payload.html);
          ensureWidgetsScript();
        } else {
          setEmbedHtml(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError("Unable to render official embed. Open directly on X.");
          setEmbedHtml(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [props.post]);

  if (!props.post) {
    return (
      <section className="panel drilldown-panel">
        <h2>X Post Drilldown</h2>
        <p className="muted">Select any feed item to inspect source context.</p>
      </section>
    );
  }

  return (
    <section className="panel drilldown-panel">
      <div className="row-between">
        <h2>X Post Drilldown</h2>
        <button type="button" className="inline-button" onClick={props.onClose}>
          Close
        </button>
      </div>

      <p className="muted">@{props.post.authorHandle}</p>
      <p>{props.post.text}</p>

      <a href={props.post.canonicalUrl} target="_blank" rel="noreferrer" className="inline-link">
        Open Source Post
      </a>

      {isLoading ? <p className="muted">Loading official embed...</p> : null}
      {error ? <p className="muted">{error}</p> : null}

      {embedHtml ? (
        <div className="embed-wrapper" dangerouslySetInnerHTML={{ __html: embedHtml }} />
      ) : (
        <p className="muted">Embed unavailable for this post from current endpoint.</p>
      )}
    </section>
  );
}
