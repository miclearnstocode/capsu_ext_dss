import { PageSkeleton } from "../components/loading-skeleton";

export default function Loading() {
  return <PageSkeleton variant="table" rows={6} label="Loading training report" />;
}
