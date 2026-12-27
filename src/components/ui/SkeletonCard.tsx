import Skeleton from "react-loading-skeleton";
import "react-loading-skeleton/dist/skeleton.css";

/** A white card that is still loading. Give it the height of the card it stands in for. */
export default function SkeletonCard({ className = "" }: { className?: string }) {
  return (
    <div className={`overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 ${className}`} aria-hidden="true">
      <Skeleton width="45%" height={16} borderRadius={6} />
      <Skeleton width="80%" height={12} borderRadius={6} className="mt-3" />
      <Skeleton width="60%" height={12} borderRadius={6} />
    </div>
  );
}
