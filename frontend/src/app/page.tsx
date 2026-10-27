import { Suspense } from "react";
import { Dashboard } from "@/features/dashboard/dashboard";
import { Loading } from "@/components/states";
export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Dashboard />
    </Suspense>
  );
}
