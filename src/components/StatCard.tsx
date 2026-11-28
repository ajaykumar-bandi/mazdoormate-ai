import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

type Props = {
  label: string;
  value: string;
  note: ReactNode;
  icon: LucideIcon;
  tone: "green" | "amber" | "blue";
};

export function StatCard({ label, value, note, icon: Icon, tone }: Props) {
  return (
    <article className="stat-card" aria-label={`${label}: ${value}`}>
      <div className="stat-top"><span>{label}</span><span className={`stat-icon ${tone}`} aria-hidden="true"><Icon size={19} /></span></div>
      <strong className="stat-value">{value}</strong>
      <span className="stat-note">{note}</span>
    </article>
  );
}
