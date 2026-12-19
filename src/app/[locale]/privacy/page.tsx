import type { Metadata } from "next";
import { LegalPageShell } from "@/components/marketing/legal-page-shell";

export const metadata: Metadata = {
  title: "Privacy Policy | Hesabu Pay",
  description:
    "How Hesabu Pay collects, uses, and protects owner mobile numbers, vehicle plate numbers, and fleet ledger records under Tanzania PDPA 2022.",
};

export default async function PrivacyPolicyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = rawLocale === "en" ? "en" : "sw";

  if (locale === "sw") {
    return (
      <LegalPageShell
        locale="sw"
        title="Sera ya Faragha (Privacy Policy)"
        lastUpdated="Imesasishwa mwisho: Desemba 19, 2026"
        subtitle="Sera hii ya Faragha inaeleza jinsi Hesabu Pay inavyokusanya, kutumia, kulinda, na kuhifadhi taarifa zako unapojisajili na kutumia mfumo wetu wa usimamizi wa hesabu za vyombo vya moto nchini Tanzania. Kwa kufungua akaunti au kutumia huduma zetu, unakubali ukusanyaji na matumizi ya taarifa kama ilivyoelezwa hapa."
        otherHref="/terms"
        otherLabel="Masharti ya Huduma"
      >
        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#0B0F19]">
            1. Sera Hii Inawahusu Akina Nani
          </h2>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <strong>Wamiliki wa Vyombo (Tajiri):</strong> Wanaofungua akaunti
              za Hesabu Pay kusajili vyombo vyao, makubaliano ya hesabu, malipo,
              na matumizi.
            </li>
            <li>
              <strong>Wahudumu (Madereva na Makondakta):</strong> Wanaoingizwa
              na mmiliki kwenye mfumo ili kupokea risiti za SMS za uthibitisho
              wa malipo.
            </li>
            <li>
              <strong>Watembeleaji wa Tovuti:</strong> Wanaotembelea kurasa za
              umma za Hesabu Pay.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#0B0F19]">
            2. Taarifa Tunazokusanya
          </h2>
          <p>
            Tunakusanya taarifa chache tu zinazohitajika kuendesha daftari lako
            la vyombo kwa usalama:
          </p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <strong>Taarifa za Akaunti ya Mmiliki:</strong> Jina kamili, namba
              ya simu ya mkononi (+255...), lugha unayopendelea (Kiswahili au
              Kiingereza), nenosiri lililosimbwa kwa Argon2id (hatuhifadhi
              nenosiri halisi), mapendeleo ya SMS, na muda uliokubali masharti ya
              PDPA.
            </li>
            <li>
              <strong>Taarifa za Chombo cha Moto:</strong> Aina ya chombo (Boda
              Boda, Bajaji, Daladala, au Nyingine), namba ya usajili ya chombo
              (Plate Number), jina la utani la chombo (hiari), hali ya chombo
              (Kinafanya kazi, Gereji, au Hakifanyi kazi), deni la awali, na
              makubaliano ya hesabu (kiasi, ratiba ya siku/wiki/mwezi, na siku
              za mapumziko).
            </li>
            <li>
              <strong>Taarifa za Wahudumu:</strong> Jina la dereva au kondakta,
              namba yake ya simu ya mkononi (kwa ajili ya risiti za SMS), na
              historia ya chombo alichopangiwa.
            </li>
            <li>
              <strong>Rekodi za Hesabu na Matumizi:</strong> Kumbukumbu za
              malipo yaliyoingizwa na mmiliki (kiasi, njia ya taslimu au simu,
              marekebisho yenye sababu), matumizi ya chombo (mafuta, gereji,
              faini, bima/leseni), na kumbukumbu za utumaji wa SMS. Hesabu Pay
              haishiki wala kuhifadhi fedha au nenosiri za miamala ya simu.
            </li>
            <li>
              <strong>Taarifa za Kiufundi na Usalama:</strong> Vidakuzi salama
              vya kikao (HTTP-only session cookies), misimbo ya OTP iliyosimbwa
              kwa hashi, na kumbukumbu za kuzuia majaribio mabaya ya kuingia.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#0B0F19]">
            3. Jinsi Tunavyotumia Taarifa
          </h2>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              Kuthibitisha namba yako ya simu kupitia OTP wakati wa usajili au
              kubadilisha nenosiri.
            </li>
            <li>
              Kukokotoa hesabu za kila siku, madeni yanayobaki, na faida halisi
              ya kila chombo.
            </li>
            <li>
              Kutuma risiti za SMS kwa madereva/makondakta na vikumbusho vya
              asubuhi kwa wamiliki.
            </li>
            <li>
              Kulinda akaunti dhidi ya udukuzi, matumizi mabaya, na kutimiza
              matakwa ya kisheria nchini Tanzania.
            </li>
          </ul>
          <p className="font-semibold text-[#0B0F19]">
            Hatuuzi taarifa zako binafsi, namba za simu, wala namba za vyombo
            kwa mtu yeyote wa tatu.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#0B0F19]">
            4. Kushiriki Taarifa na Watoa Huduma
          </h2>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <strong>Watoa Huduma za SMS:</strong> Tunatuma namba ya simu na
              ujumbe husika pekee kupitia washirika wa SMS (kama Beem Africa au
              Ghala) ili kufikisha OTP na risiti za malipo.
            </li>
            <li>
              <strong>Wahudumu Wako:</strong> Dereva au kondakta hupokea ujumbe
              wa uthibitisho wa malipo ya chombo husika pekee.
            </li>
            <li>
              <strong>Sababu za Kisheria:</strong> Pale tu ambapo sheria ya
              Jamhuri ya Muungano wa Tanzania inatulazimisha.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#0B0F19]">
            5. Utunzaji na Usalama wa Taarifa
          </h2>
          <p>
            Tunahifadhi taarifa zako kwa muda wote akaunti yako inapotumika na
            kwa mujibu wa sheria za kumbukumbu za kifedha. Tunatumia usimbaji wa
            TLS/HTTPS, Argon2id kwa nenosiri, na vikao vilivyofungwa kwa saa 1
            kulinda taarifa zako.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#0B0F19]">
            6. Haki Zako Chini ya Sheria ya PDPA (2022)
          </h2>
          <p>
            Kwa mujibu wa Sheria ya Ulinzi wa Taarifa Binafsi ya Tanzania ya
            mwaka 2022, una haki ya kuona taarifa zako, kuomba marekebisho ya
            taarifa zisizo sahihi, kuomba kufutwa kwa akaunti yako (kwa kuzingatia
            matakwa ya kisheria), au kusitisha SMS za ziada kupitia mipangilio ya
            akaunti yako.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#0B0F19]">
            7. Faragha ya Watoto &amp; Mabadiliko ya Sera
          </h2>
          <p>
            Hesabu Pay imeundwa kwa ajili ya watu wazima na wamiliki wa vyombo
            vya biashara. Hatukusanyi taarifa za watoto kwa makusudi. Tunaweza
            kusasisha sera hii mara kwa mara na tutatoa taarifa kupitia mfumo
            wetu.
          </p>
        </section>

        <section className="space-y-1">
          <h2 className="text-base font-bold text-[#0B0F19]">8. Mawasiliano</h2>
          <p>
            Hesabu Pay — Dar es Salaam, Tanzania. Kwa maswali kuhusu faragha au
            haki zako za taarifa, wasiliana nasi kupitia{" "}
            <span className="font-mono text-[#0F766E]">
              support@hesabupay.co.tz
            </span>
            .
          </p>
        </section>
      </LegalPageShell>
    );
  }

  return (
    <LegalPageShell
      locale="en"
      title="Privacy Policy"
      lastUpdated="Last updated: December 19, 2026"
      subtitle='This Privacy Policy explains how Hesabu Pay ("we," "us," or "our") collects, uses, shares, and protects information when you use our commercial fleet ledger platform and SMS receipt tools in Tanzania. By creating an account or using Hesabu Pay, you agree to allow us to collect and process your details as described in this Policy.'
      otherHref="/terms"
      otherLabel="Terms of Service"
    >
      <section className="space-y-2">
        <h2 className="text-base font-bold text-[#0B0F19]">
          1. Who This Policy Applies To
        </h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>Vehicle Owners (Tajiri):</strong> Account holders who
            register on Hesabu Pay to track vehicle hesabu agreements, daily
            collections, arrears, and expenses.
          </li>
          <li>
            <strong>Fleet Crew (Drivers &amp; Conductors):</strong> Individuals
            whose names and mobile numbers are entered by an owner solely to
            receive SMS payment confirmation receipts.
          </li>
          <li>
            <strong>Website Visitors:</strong> Individuals browsing Hesabu Pay
            public pages.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-[#0B0F19]">
          2. Information We Collect
        </h2>
        <p>
          We collect only the information required to operate your fleet ledger
          and send verification or receipt messages:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>Owner Account Details:</strong> Full name, mobile phone
            number (normalized to E.164, e.g. +255...), preferred language
            (Swahili or English), Argon2id password hash (never plain text), SMS
            notification preference, and your PDPA consent timestamp.
          </li>
          <li>
            <strong>Vehicle &amp; Agreement Details:</strong> Vehicle category
            (Boda Boda, Bajaji, Daladala, or Other), vehicle registration plate
            number, optional nickname, vehicle operational status (Active,
            Maintenance, Inactive), opening arrears balance, and hesabu
            agreement terms (expected amount, frequency, and rest/due days).
          </li>
          <li>
            <strong>Crew Details:</strong> Driver or conductor name, mobile
            phone number (for SMS payment receipts), optional national ID if
            provided by the owner, and vehicle assignment dates.
          </li>
          <li>
            <strong>Ledger &amp; Operational Records:</strong> Owner-logged
            daily obligations, payment entries and adjustments (amount, cash or
            mobile-money label recorded by the owner), vehicle expenses (fuel,
            repairs, fines, insurance/license), and SMS delivery statuses. Hesabu
            Pay does not process, store, or custody bank cards, mobile-money
            PINs, or funds.
          </li>
          <li>
            <strong>Security &amp; Technical Data:</strong> Encrypted HTTP-only
            session cookies, cryptographic HMAC-SHA256 OTP hashes, and rate-limit
            security timestamps.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-[#0B0F19]">
          3. How We Use Information
        </h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            Verify your mobile number via one-time SMS OTP during registration
            and password recovery.
          </li>
          <li>
            Maintain your vehicle-level daily hesabu ledger, arrears balances,
            and net-profit reports.
          </li>
          <li>
            Deliver payment receipt SMS messages to your assigned crew and
            consolidated reminder SMS messages to you.
          </li>
          <li>
            Protect accounts against unauthorized access, abuse, and fraud, and
            comply with applicable Tanzanian law.
          </li>
        </ul>
        <p className="font-semibold text-[#0B0F19]">
          We do not sell your mobile number, vehicle plate numbers, or ledger
          records to third parties.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-[#0B0F19]">
          4. How We Share Information
        </h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>SMS Infrastructure Providers:</strong> We pass the recipient
            phone number and SMS message text to licensed SMS gateway partners
            (such as Beem Africa or Ghala) strictly to deliver OTPs and fleet
            notifications.
          </li>
          <li>
            <strong>Cloud Hosting:</strong> Encrypted database and application
            infrastructure providers operating under strict confidentiality.
          </li>
          <li>
            <strong>Legal Compliance:</strong> Where required by law or lawful
            regulatory request in the United Republic of Tanzania.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-[#0B0F19]">
          5. Data Retention &amp; Security
        </h2>
        <p>
          We retain your account, vehicle, and ledger records while your account
          is active or as required by applicable record-keeping laws. We apply
          TLS encryption in transit, Argon2id password hashing, constant-time
          OTP verification, and strict owner-level data isolation.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-[#0B0F19]">
          6. Your Rights Under Tanzania PDPA (2022)
        </h2>
        <p>
          Under Tanzania&apos;s Personal Data Protection Act, 2022, you have the
          right to access the personal data we hold about you, request
          correction of inaccurate details, request deletion subject to legal
          retention rules, or disable optional SMS reminders in your settings.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-[#0B0F19]">
          7. Children&apos;s Privacy &amp; Policy Updates
        </h2>
        <p>
          Hesabu Pay is intended for adult vehicle owners and commercial fleet
          operators. We do not knowingly collect data from children. We may
          update this Privacy Policy from time to time and notify registered
          owners through the dashboard.
        </p>
      </section>

      <section className="space-y-1">
        <h2 className="text-base font-bold text-[#0B0F19]">8. Contact Us</h2>
        <p>
          Hesabu Pay — Dar es Salaam, Tanzania. For privacy questions or data
          requests, contact{" "}
          <span className="font-mono text-[#0F766E]">
            support@hesabupay.co.tz
          </span>
          .
        </p>
      </section>
    </LegalPageShell>
  );
}
