import { Metadata } from "next";
import { LegalPage, S } from "@/components/legal/LegalDoc";

export const metadata: Metadata = {
  title: "Promotions, Discounts, Gift Cards & Loyalty Terms | KB Stylish",
  description: "Terms for KB Stylish promotions, promo codes, gift cards and loyalty points",
};

export default function PromotionsTermsPage() {
  return (
    <LegalPage
      title="Promotions, Discounts, Gift Cards & Loyalty Terms"
      intro="These terms apply to promotional campaigns, vouchers and loyalty programmes offered by KB Stylish."
    >
      <S n="10.1" title="Promotion disclosure">
        <p>
          Each campaign shows its start and end date, eligible products or services, participating outlets or locations,
          minimum spend, how the discount is calculated, stock limitations, exclusions and redemption method. Original or
          reference prices are genuine and not manipulated.
        </p>
      </S>
      <S n="10.2" title="Combining offers">
        <p>
          Unless a campaign expressly permits stacking, promotions cannot be combined. Any restriction is disclosed before
          checkout and does not defeat a statutory entitlement.
        </p>
      </S>
      <S n="10.3" title="Coupons and promo codes">
        <p>
          Codes are valid only during the stated period and for the stated customer, product, channel or minimum spend. Codes
          may not be sold, transferred or used fraudulently. If a code fails due to a platform error, contact customer care
          before completing payment.
        </p>
      </S>
      <S n="10.4" title="Gift cards and vouchers">
        <p>
          Before sale, we display the value, validity period, redemption locations, excluded services, transferability and
          treatment of lost or damaged codes. We do not impose undisclosed fees.
        </p>
      </S>
      <S n="10.5" title="Loyalty points">
        <p>
          We display how points are earned, redeemed, adjusted and whether they expire. Changes to the programme are notified
          in advance where practicable. Accrued customer value is not removed arbitrarily, except for fraud, error or a clearly
          disclosed lawful rule.
        </p>
      </S>
    </LegalPage>
  );
}
