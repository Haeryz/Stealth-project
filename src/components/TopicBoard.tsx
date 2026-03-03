import type { TopicCluster } from "@/types/intel";

type Props = {
  topics: TopicCluster[];
  selectedTopicId: string | null;
  sentiment: number;
  onSelect: (topicId: string | null) => void;
};

function sentimentLabel(score: number): string {
  if (score <= -0.35) {
    return "Escalatory";
  }
  if (score >= 0.2) {
    return "De-escalatory";
  }
  return "Neutral";
}

export function TopicBoard(props: Props) {
  return (
    <section className="panel">
      <div className="row-between">
        <h2>Topic Command Board</h2>
        <span className="status-pill status-neutral">{sentimentLabel(props.sentiment)}</span>
      </div>

      <div className="topic-grid">
        <button
          type="button"
          className={`topic-card ${props.selectedTopicId === null ? "topic-active" : ""}`}
          onClick={() => props.onSelect(null)}
        >
          <span className="topic-title">ALL CHANNELS</span>
          <span className="topic-sub">Reset filter</span>
        </button>

        {props.topics.map((topic) => {
          const primaryCountry = Object.entries(topic.countryWeights).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "Mixed";

          return (
            <button
              key={topic.id}
              type="button"
              className={`topic-card ${props.selectedTopicId === topic.id ? "topic-active" : ""}`}
              onClick={() => props.onSelect(topic.id)}
            >
              <span className="topic-title">{topic.label}</span>
              <span className="topic-sub">{primaryCountry}</span>
              <span className="topic-metrics">
                Score {topic.score.toFixed(2)} | Vel {topic.velocity1h}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
