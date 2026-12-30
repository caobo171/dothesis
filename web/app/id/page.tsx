import { LandingPage } from "../landing/_components/LandingPage";
import { id } from "../landing/_lib/copy.id";
import { landingMetadata } from "../landing/_lib/metadata";

export const metadata = landingMetadata("id");

export default function Page() {
  return <LandingPage locale="id" copy={id} />;
}
