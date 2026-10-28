import { CompetitionAnalysis } from "@/features/analysis/competition-analysis";
import { Suspense } from "react";
import { Loading } from "@/components/states";
export default async function CompetitionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={<Loading />}>
      <CompetitionAnalysis id={id} />
    </Suspense>
  );
}
