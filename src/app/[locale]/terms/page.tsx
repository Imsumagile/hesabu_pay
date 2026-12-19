import type { Metadata } from "next";
import { LegalPageShell } from "@/components/marketing/legal-page-shell";

export const metadata: Metadata = {
  title: "Terms of Service | Hesabu Pay",
  description:
    "Terms of Service governing access to and use of the Hesabu Pay commercial fleet ledger platform in Tanzania.",
};

export default async function TermsOfServicePage({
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
        title="Masharti ya Huduma (Terms of Service)"
        lastUpdated="Yamesasishwa mwisho: Desemba 19, 2026"
        subtitle="Masharti haya yanatawala matumizi ya mfumo wa Hesabu Pay wa kusimamia hesabu za vyombo vya moto, madeni, na risiti za SMS. Kwa kufungua akaunti au kutumia Hesabu Pay, unakubali kufungwa na masharti haya na Sera yetu ya Faragha."
        otherHref="/privacy"
        otherLabel="Sera ya Faragha"
      >
        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#0B0F19]">
            1. Kuhusu Huduma ya Hesabu Pay
          </h2>
          <p>
            Hesabu Pay hutoa daftari la kidijitali kwa wamiliki wa vyombo vya
            biashara (Boda Boda, Bajaji, Daladala, na vyombo vingine) kufuatilia
            makubaliano ya hesabu, makusanyo ya kila siku, madeni, matumizi ya
            gereji/mafuta, na risiti za SMS kwa wahudumu.
          </p>
          <p className="font-semibold text-[#0B0F19]">
            Hesabu Pay ni chombo cha kutunza kumbukumbu pekee — si benki, si
            kampuni ya simu za fedha, na haishiki wala kuhamisha fedha za
            watumiaji.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#0B0F19]">
            2. Usajili wa Akaunti na Idhini ya Taarifa
          </h2>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              Unapaswa kuwa na uwezo wa kisheria kuingia mkataba na kutoa
              taarifa sahihi (ikiwemo jina lako, namba ya simu ya mkononi, na
              namba za usajili za vyombo vyako).
            </li>
            <li>
              Kwa kujisajili, unakubali kuturuhusu kukusanya na kuhifadhi namba
              yako ya simu, taarifa za vyombo vyako, na kumbukumbu za hesabu kwa
              mujibu wa Sera ya Faragha na Sheria ya PDPA ya Tanzania.
            </li>
            <li>
              Unawajibika kutunza usiri wa nenosiri lako na misimbo ya OTP.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#0B0F19]">
            3. Wajibu wa Mmiliki wa Chombo
          </h2>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              Kuhakikisha namba za vyombo (plate numbers), viwango vya hesabu,
              malipo, na matumizi unayoyaingiza ni sahihi.
            </li>
            <li>
              Kuhakikisha madereva au makondakta unaowasajili wanakubali
              kupokea ujumbe mfupi (SMS) wa uthibitisho wa malipo ya hesabu.
            </li>
            <li>
              Hesabu Pay haihusiki na migogoro ya kimkataba kati ya mmiliki na
              dereva au kondakta wake; mfumo hutoa kumbukumbu za kile
              kilichoingizwa na mmiliki.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#0B0F19]">
            4. Matumizi Yanayokubalika na Kusitishwa kwa Akaunti
          </h2>
          <p>
            Hurusiwi kutumia Hesabu Pay kutuma ujumbe taka (spam), kujaribu
            kudukua mfumo, au kuingiza taarifa za uongo. Tunaweza kusitisha au
            kuzuia akaunti inayokiuka masharti haya au sheria za Tanzania, bila
            kufuta kumbukumbu za kihistoria pale inapohitajika kisheria.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#0B0F19]">
            5. Huduma za Watu wa Tatu, Kanusho na Kikomo cha Dhima
          </h2>
          <p>
            Utumaji wa SMS hutegemea watoa huduma wa mitandao ya simu na
            wasambazaji wa SMS (kama Beem Africa au Ghala). Huduma inatolewa
            &ldquo;kama ilivyo&rdquo; na hatutawajibika kwa hasara zisizo za
            moja kwa moja zinazotokana na hitilafu za mtandao au taarifa
            zilizoingizwa kimakosa na mtumiaji.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#0B0F19]">
            6. Sheria Inayotumika na Mawasiliano
          </h2>
          <p>
            Masharti haya yanatawaliwa na sheria za Jamhuri ya Muungano wa
            Tanzania. Kwa maswali yoyote, wasiliana nasi kupitia{" "}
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
      title="Terms of Service"
      lastUpdated="Last updated: December 19, 2026"
      subtitle='These Terms of Service ("Terms") govern your access to and use of Hesabu Pay. By creating an account or using Hesabu Pay, you agree to be bound by these Terms and our Privacy Policy, and you consent to the collection of your mobile number and vehicle details.'
      otherHref="/privacy"
      otherLabel="Privacy Policy"
    >
      <section className="space-y-2">
        <h2 className="text-base font-bold text-[#0B0F19]">1. The Service</h2>
        <p>
          Hesabu Pay provides a digital fleet ledger for commercial vehicle
          owners (Boda Boda, Bajaji, Daladala, and other vehicles) to configure
          hesabu agreements, log daily collections and arrears, record vehicle
          expenses, and send SMS payment confirmations to crew.
        </p>
        <p className="font-semibold text-[#0B0F19]">
          Hesabu Pay is strictly a record-keeping and notification tool — we are
          not a bank or payment processor and do not custody or transfer user
          funds.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-[#0B0F19]">
          2. Eligibility, Registration &amp; Data Consent
        </h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            You must be legally capable of entering into a binding agreement and
            provide accurate registration details (full name, mobile phone
            number, and vehicle plate numbers).
          </li>
          <li>
            By registering, you agree to allow us to collect and store your
            mobile number, vehicle details, and fleet ledger entries in
            accordance with our Privacy Policy and Tanzania&apos;s PDPA 2022.
          </li>
          <li>
            You are responsible for keeping your password and OTP codes
            confidential and for all activity under your account.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-[#0B0F19]">
          3. Owner Responsibilities
        </h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            Ensure all vehicle plate numbers, hesabu rates, payment entries, and
            expense records you submit are accurate.
          </li>
          <li>
            Ensure crew members (drivers and conductors) whose phone numbers you
            add are informed that they will receive automated SMS payment
            receipts.
          </li>
          <li>
            Hesabu Pay is not a party to employment or rental agreements between
            vehicle owners and crew members.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-[#0B0F19]">
          4. Acceptable Use &amp; Account Suspension
        </h2>
        <p>
          You agree not to misuse the Service, send unsolicited spam, attempt
          unauthorized access, or violate Tanzanian law. We reserve the right to
          suspend accounts that violate these Terms or pose a security risk,
          while preserving historical ledger records as required.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-[#0B0F19]">
          5. Third-Party SMS Gateways, Disclaimers &amp; Liability
        </h2>
        <p>
          SMS delivery relies on third-party telecommunications carriers and SMS
          gateways (such as Beem Africa or Ghala). The Service is provided
          &ldquo;as is&rdquo; and &ldquo;as available.&rdquo; To the maximum
          extent permitted by law, Hesabu Pay is not liable for indirect or
          consequential damages, carrier delays, or losses arising from
          inaccurate records entered by users.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-[#0B0F19]">
          6. Governing Law &amp; Contact
        </h2>
        <p>
          These Terms are governed by the laws of the United Republic of
          Tanzania. For questions, contact{" "}
          <span className="font-mono text-[#0F766E]">
            support@hesabupay.co.tz
          </span>
          .
        </p>
      </section>
    </LegalPageShell>
  );
}
