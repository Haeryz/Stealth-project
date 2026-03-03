import type { XPost } from "@/types/intel";

type Props = {
  posts: XPost[];
  selectedCountries: string[];
  onSelectPost: (post: XPost) => void;
};

export function LiveFeed(props: Props) {
  return (
    <section className="panel feed-panel">
      <div className="row-between">
        <h2>Live X Topic Radar</h2>
        <span className="status-pill status-neutral">{props.posts.length} items</span>
      </div>

      <div className="feed-list">
        {props.posts.length === 0 ? (
          <p className="muted">No posts currently match this filter. Pipeline may be degraded.</p>
        ) : null}

        {props.posts.map((post) => (
          <button key={`${post.authorHandle}-${post.tweetId}`} type="button" className="feed-item" onClick={() => props.onSelectPost(post)}>
            <div className="row-between">
              <span className="handle">@{post.authorHandle}</span>
              <span className="timestamp">{post.createdAtIso ? new Date(post.createdAtIso).toLocaleTimeString() : "just now"}</span>
            </div>
            <p>{post.text}</p>
            <div className="chip-row">
              {post.countryHints.slice(0, 2).map((hint) => (
                <span key={hint} className={`chip ${props.selectedCountries.includes(hint) ? "chip-active" : ""}`}>
                  {hint}
                </span>
              ))}
              {post.topicHints.slice(0, 2).map((hint) => (
                <span key={hint} className="chip chip-alt">
                  #{hint}
                </span>
              ))}
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
