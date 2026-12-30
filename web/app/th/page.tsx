import { LandingPage } from "../landing/_components/LandingPage";
import { th } from "../landing/_lib/copy.th";
import { landingMetadata } from "../landing/_lib/metadata";

export const metadata = landingMetadata("th");

export default function Page() {
  return <LandingPage locale="th" copy={th} />;
}
