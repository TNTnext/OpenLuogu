import type { ReactNode } from "react";

export function Panel({
  title,
  extra,
  children,
  className = "",
}: {
  title?: ReactNode;
  extra?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`ol-panel ${className}`}>
      {title ? (
        <header className="ol-panel-header">
          <h2>{title}</h2>
          {extra ? <div>{extra}</div> : null}
        </header>
      ) : null}
      <div className="ol-panel-body">{children}</div>
    </section>
  );
}

export function DifficultyBadge({ value }: { value: number }) {
  const labels = ["", "入门", "普及−", "普及/提高−", "普及+/提高", "提高+/省选−", "省选/NOI−", "NOI/NOI+"];
  const colors = ["", "#fe4c61", "#f39c11", "#ffc116", "#52c41a", "#3498db", "#9d3dcf", "#0e1d69"];
  return (
    <span className="ol-difficulty" style={{ color: colors[value] ?? "#595959" }}>
      {labels[value] ?? `难度 ${value}`}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const labels: Record<string, string> = {
    accepted: "AC",
    wrong_answer: "WA",
    time_limit_exceeded: "TLE",
    memory_limit_exceeded: "MLE",
    runtime_error: "RE",
    compile_error: "CE",
    output_limit_exceeded: "OLE",
    system_error: "SE",
    queued: "Waiting",
    judging: "Judging",
  };
  return <span className={`ol-status ol-status-${status}`}>{labels[status] ?? status}</span>;
}

export function StatBlock({
  label,
  value,
  note,
}: {
  label: string;
  value: ReactNode;
  note?: string;
}) {
  return (
    <div className="ol-stat">
      <span>{label}</span>
      <strong>{value}</strong>
      {note ? <small>{note}</small> : null}
    </div>
  );
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="ol-empty">
      <strong>{title}</strong>
      <p>{description}</p>
    </div>
  );
}
