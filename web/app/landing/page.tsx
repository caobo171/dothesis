import { LandingPage } from "./_components/LandingPage";
import { landingMetadata } from "./_lib/metadata";

export const metadata = landingMetadata("en");

export default function Page() {
  return <LandingPage locale="en" />;
}
