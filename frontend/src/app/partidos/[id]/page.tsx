import { GameDetail } from "@/features/games/game-detail";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <GameDetail id={id} />;
}
