import { render, screen, fireEvent, act } from "@testing-library/react";
import OfferPopup from "../OfferPopup";
import HeroBanner from "../HeroBanner";
import { HERO_BANNERS, OFFER_POPUP, POPUP_KEY, todayKey } from "../banners";
import { fetchHomeBanners, fetchHomePopup } from "@/lib/homeContent";

jest.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));
jest.mock("@/lib/homeContent", () => ({
  ...jest.requireActual("@/lib/homeContent"),
  fetchHomePopup: jest.fn(),
  fetchHomeBanners: jest.fn(),
}));
const popupMock = fetchHomePopup as jest.Mock;
const bannersMock = fetchHomeBanners as jest.Mock;

const ROW = {
  id: "p1",
  title: "Glow up before the big day",
  body: "Herbal Gold O-Step Facial + Free Haircut & Beard Trim — Rs. 999",
  cta_text: "Book now",
  image_url: null,
  action_route: "book",
  is_active: true,
  starts_at: null,
  ends_at: null,
  updated_at: "2026-12-06T00:00:00Z",
};

describe("home offer popup (once a day, from home_popup)", () => {
  beforeEach(() => {
    localStorage.clear();
    popupMock.mockReset().mockResolvedValue(ROW);
  });

  it("shows the admin's row on the first visit of the day and records the date", async () => {
    await act(async () => render(<OfferPopup />));
    expect(screen.getByTestId("offer-popup")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: ROW.title })).toBeInTheDocument();
    expect(screen.getByText(ROW.body)).toBeInTheDocument();
    expect(localStorage.getItem(POPUP_KEY)).toBe(todayKey());
  });

  it("uses the row's button text and maps the destination key to a site route", async () => {
    popupMock.mockResolvedValue({ ...ROW, cta_text: "Shop the sale", action_route: "shop" });
    await act(async () => render(<OfferPopup />));
    expect(screen.getByRole("link", { name: "Shop the sale" })).toHaveAttribute("href", "/shop");
  });

  it("stays hidden when already shown today, without asking the database", async () => {
    localStorage.setItem(POPUP_KEY, todayKey());
    await act(async () => render(<OfferPopup />));
    expect(screen.queryByTestId("offer-popup")).toBeNull();
    expect(popupMock).not.toHaveBeenCalled();
  });

  it("no active row: no popup, and the day is not used up", async () => {
    popupMock.mockResolvedValue(null);
    await act(async () => render(<OfferPopup />));
    expect(screen.queryByTestId("offer-popup")).toBeNull();
    expect(localStorage.getItem(POPUP_KEY)).toBeNull();
  });

  it("database unreachable: falls back to the bundled seasonal artwork", async () => {
    popupMock.mockRejectedValue(new Error("offline"));
    await act(async () => render(<OfferPopup />));
    expect(screen.getByRole("dialog", { name: OFFER_POPUP.label })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Book now" })).toHaveAttribute("href", "/book-a-stylist");
  });

  it("Not today and Escape close it", async () => {
    const { unmount } = await act(async () => render(<OfferPopup />));
    fireEvent.click(screen.getByRole("button", { name: "Not today" }));
    expect(screen.queryByTestId("offer-popup")).toBeNull();
    unmount();

    localStorage.clear();
    await act(async () => render(<OfferPopup />));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByTestId("offer-popup")).toBeNull();
  });
});

describe("home hero", () => {
  beforeEach(() => bannersMock.mockReset());

  it("no live banner rows: the bundled AI set, each slide a labelled link", async () => {
    bannersMock.mockResolvedValue([]);
    await act(async () => render(<HeroBanner />));
    for (const b of HERO_BANNERS) {
      expect(b.desktop).toMatch(/^\/banners\/ai\//);
      expect(b.mobile).toMatch(/^\/banners\/ai\//);
      expect(screen.getByRole("link", { name: b.label })).toHaveAttribute("href", b.href);
    }
  });

  it("live banner rows replace the bundled set, in order, with site routes", async () => {
    bannersMock.mockResolvedValue([
      { id: "a", image_url: "https://x.supabase.co/a.jpg", image_url_desktop: null, label: "Winter care", action_route: "shop", sort_order: 1, is_active: true },
      { id: "b", image_url: "https://x.supabase.co/b.jpg", image_url_desktop: "https://x.supabase.co/b-d.jpg", label: "Earn points", action_route: "rewards", sort_order: 2, is_active: true },
    ]);
    await act(async () => render(<HeroBanner />));
    expect(screen.getByRole("link", { name: "Winter care" })).toHaveAttribute("href", "/shop");
    expect(screen.getByRole("link", { name: "Earn points" })).toHaveAttribute("href", "/profile");
    expect(screen.queryByRole("link", { name: HERO_BANNERS[0].label })).toBeNull();
  });

  it("database unreachable: keeps the bundled set", async () => {
    bannersMock.mockRejectedValue(new Error("offline"));
    await act(async () => render(<HeroBanner />));
    expect(screen.getByRole("link", { name: HERO_BANNERS[0].label })).toBeInTheDocument();
  });
});
