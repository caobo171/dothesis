import { Suspense } from "react";

import { LoadingText } from "@/app/components/common/LoadingText";
import Credit from "./_components/Credit";

export default function CreditPage() {
  return (
    <Suspense fallback={<LoadingText />}>
      <Credit />
    </Suspense>
  );
}
