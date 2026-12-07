import { PageSkeleton } from "../../components/loading-skeleton";

export default function Loading() {
  return <PageSkeleton variant="cards" rows={6} label="Loading forms to review" />;
}
