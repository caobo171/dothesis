import { Suspense } from "react";

import { LoadingText } from "@/app/components/common/LoadingText";
import Transactions from "./_components/Transactions";

export default function TransactionsPage() {
  return (
    <Suspense fallback={<LoadingText />}>
      <Transactions />
    </Suspense>
  );
}
