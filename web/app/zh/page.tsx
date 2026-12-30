import { LandingPage } from "../landing/_components/LandingPage";
import { zh } from "../landing/_lib/copy.zh";
import { landingMetadata } from "../landing/_lib/metadata";

export const metadata = landingMetadata("zh");

export default function Page() {
  return <LandingPage locale="zh" copy={zh} />;
}
