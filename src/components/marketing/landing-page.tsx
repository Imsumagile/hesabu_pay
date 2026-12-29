"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  MessageSquareText,
  Receipt,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Logo } from "@/components/brand/logo";
import { LandingNav } from "@/components/marketing/landing-nav";
import { InteractiveLedgerPreview } from "@/components/marketing/interactive-ledger-preview";

const FEATURE_ICONS = [
  ClipboardCheck,
  MessageSquareText,
  Receipt,
  SlidersHorizontal,
];

export function LandingPage() {
  const tHero = useTranslations("hero");
  const tProof = useTranslations("proof");
  const tFeatures = useTranslations("features");
  const tWorkflow = useTranslations("workflow");
  const tPricing = useTranslations("pricing");
  const tFaq = useTranslations("faq");
  const tFooter = useTranslations("footer");
  const tNav = useTranslations("nav");

  const featureCards = tFeatures.raw("cards") as Array<{
    num: string;
    title: string;
    desc: string;
  }>;
  const workflowSteps = tWorkflow.raw("steps") as Array<{
    step: string;
    title: string;
    desc: string;
  }>;
  const starterFeatures = tPricing.raw("starter.features") as string[];
  const fleetFeatures = tPricing.raw("fleet.features") as string[];
  const faqItems = tFaq.raw("items") as Array<{ q: string; a: string }>;

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#0B0F19]">
      {/* 1. Sticky Top Navigation */}
      <LandingNav />

      <main>
        {/* 2. Hero Section (Split 2-Column Asymmetric Grid) */}
        <section className="relative overflow-hidden border-b border-[#E5E7EB] bg-white py-12 sm:py-16 lg:py-20">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#0F766E]/25 bg-[#0F766E]/5 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#0F766E]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                {tHero("eyebrow")}
              </div>

              <h1 className="mt-5 text-3xl font-extrabold leading-[1.12] tracking-tight text-[#0B0F19] sm:text-4xl lg:text-5xl">
                {tHero("title")}
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#4B5563] sm:text-lg">
                {tHero("subtitle")}
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Button size="lg" asChild className="h-12 px-6 text-base">
                  <Link href="/register">
                    {tHero("primaryCta")}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  asChild
                  className="h-12 px-6 text-base"
                >
                  <a href="#preview">{tHero("secondaryCta")}</a>
                </Button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] shadow-lg">
                <Image
                  src="/images/marketing/fleet-hero.webp"
                  alt="Tanzanian commercial transport fleet — Daladala, Bajaji, and Boda Boda"
                  width={1400}
                  height={788}
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  priority
                  className="h-auto w-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 3. Operational Proof Strip (3-Column Metrics) */}
        <section className="border-b border-[#E5E7EB] bg-[#FAFAFA] py-10 sm:py-12">
          <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 px-4 sm:grid-cols-3 sm:gap-6 sm:px-6 lg:px-8">
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-6">
              <p className="font-financial text-2xl font-extrabold text-[#0F766E] sm:text-3xl">
                {tProof("m1Value")}
              </p>
              <p className="mt-1.5 text-base font-bold text-[#0B0F19]">
                {tProof("m1Label")}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-[#4B5563]">
                {tProof("m1Desc")}
              </p>
            </div>
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-6">
              <p className="font-financial text-2xl font-extrabold text-[#0F766E] sm:text-3xl">
                {tProof("m2Value")}
              </p>
              <p className="mt-1.5 text-base font-bold text-[#0B0F19]">
                {tProof("m2Label")}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-[#4B5563]">
                {tProof("m2Desc")}
              </p>
            </div>
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-6">
              <p className="font-financial text-2xl font-extrabold text-[#0F766E] sm:text-3xl">
                {tProof("m3Value")}
              </p>
              <p className="mt-1.5 text-base font-bold text-[#0B0F19]">
                {tProof("m3Label")}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-[#4B5563]">
                {tProof("m3Desc")}
              </p>
            </div>
          </div>
        </section>

        {/* 3b. Interactive Ledger Preview */}
        <section
          id="preview"
          className="border-b border-[#E5E7EB] bg-white py-12 sm:py-16"
        >
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <InteractiveLedgerPreview />
          </div>
        </section>

        {/* 4. Core Capabilities Bento Grid (4 Cards) */}
        <section id="features" className="scroll-mt-20 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[#0F766E]">
                {tFeatures("eyebrow")}
              </p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[#0B0F19] sm:text-3xl">
                {tFeatures("title")}
              </h2>
              <p className="mt-3 text-base text-[#4B5563]">
                {tFeatures("subtitle")}
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2">
              {featureCards.map((card, index) => {
                const Icon = FEATURE_ICONS[index] ?? ClipboardCheck;
                return (
                  <Card
                    key={card.num}
                    className="transition-colors hover:border-[#0F766E]/40"
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#0F766E]/10 text-[#0F766E]">
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="font-financial text-sm font-bold text-[#9CA3AF]">
                          {card.num}
                        </span>
                      </div>
                      <CardTitle className="pt-3 text-xl">
                        {card.title}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm leading-relaxed text-[#4B5563] sm:text-base">
                        {card.desc}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* 5. Control Plane Workflow Section (Dark Obsidian #0B0F19 Band) */}
        <section
          id="how-it-works"
          className="scroll-mt-20 border-y border-[#1F2937] bg-[#0B0F19] py-16 text-white sm:py-20"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[#10B981]">
                {tWorkflow("eyebrow")}
              </p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                {tWorkflow("title")}
              </h2>
              <p className="mt-3 text-base text-slate-300">
                {tWorkflow("subtitle")}
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {workflowSteps.map((item) => (
                <div
                  key={item.step}
                  className="relative rounded-xl border border-[#1F2937] bg-[#111827] p-6"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-financial inline-flex h-8 items-center rounded-md border border-[#10B981]/30 bg-[#10B981]/10 px-2.5 text-xs font-bold text-[#10B981]">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 6. Pricing Section (2 Transparent Tiers) */}
        <section id="pricing" className="scroll-mt-20 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-[#0F766E]">
                {tPricing("eyebrow")}
              </p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[#0B0F19] sm:text-3xl">
                {tPricing("title")}
              </h2>
              <p className="mt-3 text-base text-[#4B5563]">
                {tPricing("subtitle")}
              </p>
            </div>

            <div className="mx-auto mt-10 grid max-w-4xl grid-cols-1 gap-6 md:grid-cols-2">
              {/* Starter Tier */}
              <Card className="flex flex-col justify-between p-6 sm:p-8">
                <div>
                  <span className="inline-block rounded-md border border-[#E5E7EB] bg-[#FAFAFA] px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                    {tPricing("starter.badge")}
                  </span>
                  <h3 className="mt-4 text-xl font-extrabold text-[#0B0F19]">
                    {tPricing("starter.name")}
                  </h3>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="font-financial text-3xl font-extrabold text-[#0B0F19]">
                      {tPricing("starter.price")}
                    </span>
                    <span className="text-sm text-[#4B5563]">
                      {tPricing("starter.period")}
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-[#4B5563]">
                    {tPricing("starter.desc")}
                  </p>
                  <ul className="mt-6 space-y-3 border-t border-[#E5E7EB] pt-6">
                    {starterFeatures.map((feat) => (
                      <li
                        key={feat}
                        className="flex items-start gap-2.5 text-sm text-[#0B0F19]"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <Button variant="outline" size="lg" asChild className="mt-8 w-full">
                  <Link href="/register">{tPricing("starter.cta")}</Link>
                </Button>
              </Card>

              {/* Fleet Tier */}
              <Card className="flex flex-col justify-between border-[#0F766E] bg-[#0B0F19] p-6 text-white shadow-lg sm:p-8">
                <div>
                  <span className="inline-block rounded-md border border-[#10B981]/30 bg-[#10B981]/15 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-[#10B981]">
                    {tPricing("fleet.badge")}
                  </span>
                  <h3 className="mt-4 text-xl font-extrabold text-white">
                    {tPricing("fleet.name")}
                  </h3>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="font-financial text-3xl font-extrabold text-white">
                      {tPricing("fleet.price")}
                    </span>
                    <span className="text-sm text-slate-300">
                      {tPricing("fleet.period")}
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-slate-300">
                    {tPricing("fleet.desc")}
                  </p>
                  <ul className="mt-6 space-y-3 border-t border-[#1F2937] pt-6">
                    {fleetFeatures.map((feat) => (
                      <li
                        key={feat}
                        className="flex items-start gap-2.5 text-sm text-slate-100"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <Button size="lg" asChild className="mt-8 w-full">
                  <Link href="/register">{tPricing("fleet.cta")}</Link>
                </Button>
              </Card>
            </div>
          </div>
        </section>

        {/* 7. FAQ Accordion */}
        <section
          id="faq"
          className="scroll-mt-20 border-t border-[#E5E7EB] bg-white py-16 sm:py-20"
        >
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-[#0F766E]">
                {tFaq("eyebrow")}
              </p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[#0B0F19] sm:text-3xl">
                {tFaq("title")}
              </h2>
            </div>

            <Accordion type="single" collapsible className="mt-8">
              {faqItems.map((item, idx) => (
                <AccordionItem key={item.q} value={`faq-${idx}`}>
                  <AccordionTrigger>{item.q}</AccordionTrigger>
                  <AccordionContent>{item.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>
      </main>

      {/* Footer with Dar es Salaam presence & Tanzania PDPA Notice */}
      <footer className="border-t border-[#1F2937] bg-[#0B0F19] py-12 text-slate-300">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 sm:px-6 md:grid-cols-12 lg:px-8">
          <div className="md:col-span-5">
            <Logo dark />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
              {tFooter("description")}
            </p>
            <p className="font-financial mt-3 text-xs text-[#10B981]">
              {tFooter("location")}
            </p>
          </div>

          <div className="md:col-span-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white">
              <ShieldCheck className="h-4 w-4 text-[#10B981]" />
              {tFooter("pdpaTitle")}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-400">
              {tFooter("pdpaText")}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-6 md:col-span-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-white">
                {tFooter("linksTitle")}
              </p>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <a href="#how-it-works" className="hover:text-white">
                    {tNav("howItWorks")}
                  </a>
                </li>
                <li>
                  <a href="#features" className="hover:text-white">
                    {tNav("features")}
                  </a>
                </li>
                <li>
                  <a href="#pricing" className="hover:text-white">
                    {tNav("pricing")}
                  </a>
                </li>
                <li>
                  <a href="#faq" className="hover:text-white">
                    {tNav("faq")}
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-white">
                {tFooter("accountTitle")}
              </p>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <Link href="/login" className="hover:text-white">
                    {tNav("login")}
                  </Link>
                </li>
                <li>
                  <Link href="/register" className="text-[#10B981] hover:underline">
                    {tNav("startFree")}
                  </Link>
                </li>
                <li>
                  <Link href="/privacy" className="hover:text-white">
                    {tFooter("privacyPolicy")}
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="hover:text-white">
                    {tFooter("termsOfService")}
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mx-auto mt-10 max-w-7xl border-t border-[#1F2937] px-4 pt-6 text-xs text-slate-500 sm:px-6 lg:px-8">
          {tFooter("copyright")}
        </div>
      </footer>
    </div>
  );
}
