import { Hero } from "@/components/Hero";
import { Predictor } from "@/components/Predictor";
import { ChartSimulator } from "@/components/ChartSimulator";
import { AlternateBoarding } from "@/components/AlternateBoarding";
import { CompareClasses } from "@/components/CompareClasses";
import { SplitTicket } from "@/components/SplitTicket";
import { SavedScenarios } from "@/components/SavedScenarios";
import { Tatkal } from "@/components/Tatkal";
import { HowItWorks } from "@/components/HowItWorks";
import { Faq } from "@/components/Faq";
import { GuidedRedirect } from "@/components/GuidedRedirect";

export default function HomePage() {
  return (
    <>
      <GuidedRedirect />
      <Hero />
      <Predictor />
      <ChartSimulator />
      <AlternateBoarding />
      <CompareClasses />
      <SplitTicket />
      <SavedScenarios />
      <Tatkal />
      <HowItWorks />
      <Faq />
    </>
  );
}
