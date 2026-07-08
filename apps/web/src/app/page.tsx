import { FaqSection } from "@/components/landing/faq-section";
import { FeaturesSection } from "@/components/landing/features-section";
import { HeroSection } from "@/components/landing/hero-section";
import { HowItWorksSection } from "@/components/landing/how-it-works-section";
import { NoPatientDataStrip } from "@/components/landing/no-patient-data-strip";
import { PricingSection } from "@/components/landing/pricing-section";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { TrustSection } from "@/components/landing/trust-section";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1 bg-bg">
        <HeroSection />
        <HowItWorksSection />
        <FeaturesSection />
        <TrustSection />
        <NoPatientDataStrip />
        <PricingSection />
        <FaqSection />
      </main>
      <SiteFooter />
    </>
  );
}
