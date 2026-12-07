import { PageSkeleton } from "../../components/loading-skeleton";

export default function Loading() {
  return <PageSkeleton variant="form" rows={6} label="Loading account management" />;
}
