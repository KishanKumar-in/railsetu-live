import type { Metadata } from "next";
import { GuidedDemo } from "@/components/GuidedDemo";

export const metadata: Metadata = {
  title: "60-second guided demo — RailSetu Live",
  description:
    "A scripted walkthrough of RailSetu Live: WL 46 prediction, the Katihar alternate-boarding trick, a ₹600 split ticket and a Tatkal reminder. Demo data only.",
};

export default function DemoPage() {
  return <GuidedDemo />;
}
