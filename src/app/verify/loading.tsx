import { PageSkeleton } from "../components/loading-skeleton";

export default function Loading() {
  return <PageSkeleton variant="table" rows={7} label="Loading submissions" />;
}
