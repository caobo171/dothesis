import { LandingPage } from "../landing/_components/LandingPage";
import { landingMetadata } from "../landing/_lib/metadata";

export const metadata = landingMetadata("vi");

export default function Page() {
  return <LandingPage locale="vi" />;
}
