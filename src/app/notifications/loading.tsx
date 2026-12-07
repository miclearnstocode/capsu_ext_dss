import { PageSkeleton } from "../components/loading-skeleton";

export default function Loading() {
  return <PageSkeleton variant="list" rows={4} label="Loading notifications" />;
}
