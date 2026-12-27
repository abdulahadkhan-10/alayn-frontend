import Skeleton from "react-loading-skeleton";
import SkeletonCard from "./SkeletonCard";

/** Shown while a page opens: the shared page header, then a list. */
export default function PageSkeleton() {
  return (
    <div className="mx-auto max-w-[1500px] space-y-6" role="status" aria-label="Loading page">
      <SkeletonCard className="h-[94px]" />
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5" aria-hidden="true">
        <Skeleton count={7} height={44} borderRadius={12} className="mb-3" />
      </div>
    </div>
  );
}
