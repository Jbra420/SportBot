import { Chat } from "@/features/chat/chat";
import { Suspense } from "react";
import { Loading } from "@/components/states";
export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Chat />
    </Suspense>
  );
}
