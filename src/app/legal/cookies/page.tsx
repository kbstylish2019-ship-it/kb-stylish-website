import { Metadata } from "next";
import { L, LegalPage, S } from "@/components/legal/LegalDoc";

export const metadata: Metadata = {
  title: "Cookies & Tracking Notice | KB Stylish",
  description: "How KB Stylish uses cookies and similar technologies",
};

export default function CookiesNoticePage() {
  return (
    <LegalPage
      title="Cookies & Tracking Notice"
      intro={<>This notice supplements our <L href="/legal/privacy">Privacy Policy</L>.</>}
    >
      <S n="7.1" title="Essential technologies">
        <p>
          We use essential cookies and similar technologies to operate the website and app, keep your session secure, remember
          your cart, support checkout and prevent fraud. These are necessary for the platform functions you request.
        </p>
      </S>
      <S n="7.2" title="Analytics and performance">
        <p>
          Where enabled, analytics technologies help us understand visits, page performance, search activity and technical
          errors so we can improve the platform. Data is aggregated or pseudonymised where practicable.
        </p>
      </S>
      <S n="7.3" title="Advertising and personalisation">
        <p>
          Advertising pixels or personalisation tools are used only with appropriate notice and consent where required.
          Marketing tracking is not enabled before your choice where consent is legally required.
        </p>
      </S>
      <S n="7.4" title="Managing preferences">
        <p>
          You can manage non-essential cookies through your browser and device settings. Disabling essential cookies may affect
          account, cart or checkout functions.
        </p>
      </S>
    </LegalPage>
  );
}
