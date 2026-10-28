import { Suspense } from "react";
import { Loading } from "@/components/states";
import { Matchups } from "@/features/matchups/matchups";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Matchups />
    </Suspense>
  );
}
