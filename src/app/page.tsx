import { Suspense } from "react";
import { Collection } from "@/components/Collection";

export default function Page() {
  return (
    <Suspense fallback={<p>Loading...</p>}>
      <Collection />
    </Suspense>
  );
}
