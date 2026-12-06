import { render, screen, fireEvent, act } from "@testing-library/react";
import OfferPopup from "../OfferPopup";
import HeroBanner from "../HeroBanner";
import { HERO_BANNERS, POPUP_KEY, todayKey } from "../banners";

describe("home offer popup (once a day)", () => {
  beforeEach(() => localStorage.clear());

  it("shows on the first visit of the day and records the date", async () => {
    await act(async () => render(<OfferPopup />));
    expect(screen.getByTestId("offer-popup")).toBeInTheDocument();
    expect(localStorage.getItem(POPUP_KEY)).toBe(todayKey());
  });

  it("stays hidden when already shown today", async () => {
    localStorage.setItem(POPUP_KEY, todayKey());
    await act(async () => render(<OfferPopup />));
    expect(screen.queryByTestId("offer-popup")).toBeNull();
  });

  it("Not today and Escape close it; Book now links to booking", async () => {
    const { unmount } = await act(async () => render(<OfferPopup />));
    expect(screen.getByRole("link", { name: "Book now" })).toHaveAttribute("href", "/book-a-stylist");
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
  it("uses only the AI banner set, each slide a labelled link", () => {
    render(<HeroBanner />);
    for (const b of HERO_BANNERS) {
      expect(b.desktop).toMatch(/^\/banners\/ai\//);
      expect(b.mobile).toMatch(/^\/banners\/ai\//);
      expect(screen.getByRole("link", { name: b.label })).toHaveAttribute("href", b.href);
    }
  });
});
