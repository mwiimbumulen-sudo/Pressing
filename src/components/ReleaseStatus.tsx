/** Combined publish + moderation state, as artists and admins see it. */
export default function ReleaseStatus({ status, moderation }: { status: string; moderation: string }) {
  if (moderation === "pending") return <span className="status pending">In review</span>;
  if (moderation === "rejected") return <span className="status rejected">Changes needed</span>;
  if (moderation === "removed") return <span className="status rejected">Removed</span>;
  return <span className={`status ${status}`}>{status === "published" ? "Live" : status[0].toUpperCase() + status.slice(1)}</span>;
}
