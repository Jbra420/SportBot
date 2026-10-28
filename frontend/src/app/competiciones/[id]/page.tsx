import { CompetitionAnalysis } from "@/features/analysis/competition-analysis";
export default async function CompetitionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CompetitionAnalysis id={id} />;
}
