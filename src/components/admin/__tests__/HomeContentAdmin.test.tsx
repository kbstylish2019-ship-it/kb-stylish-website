import { render, screen, fireEvent, act, waitFor } from "@testing-library/react";
import HomeContentAdmin from "../HomeContentAdmin";

/** Records every Supabase call; each query resolves to whatever `result` returns for its table. */
const calls: { table: string; op: string; payload?: unknown; eq?: [string, unknown] }[] = [];
const uploads: string[] = [];
let failWrites: string | null = null;

function builder(table: string) {
  let entry: (typeof calls)[number] | null = null;
  const res = () =>
    failWrites
      ? { data: null, error: { message: failWrites } }
      : { data: { id: "new-id", ...(entry?.payload as object), sort_order: (entry?.payload as any)?.sort_order ?? 1 }, error: null };
  const b: any = {
    select: () => b,
    order: () => b,
    limit: () => b,
    single: () => Promise.resolve(res()),
    then: (ok: any, bad: any) => Promise.resolve(res()).then(ok, bad),
  };
  for (const op of ["insert", "update", "delete"]) {
    b[op] = (payload?: unknown) => {
      entry = { table, op, payload };
      calls.push(entry);
      return b;
    };
  }
  b.eq = (col: string, val: unknown) => {
    if (entry) entry.eq = [col, val];
    return b;
  };
  return b;
}

jest.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    from: (t: string) => builder(t),
    storage: {
      from: () => ({
        upload: (path: string) => {
          uploads.push(path);
          return Promise.resolve({ error: null });
        },
        getPublicUrl: (path: string) => ({ data: { publicUrl: `https://cdn.test/home-media/${path}` } }),
      }),
    },
  }),
}));

const POPUP = {
  id: "p1",
  title: "Glow up before the big day",
  body: "Herbal Gold O-Step Facial + Free Haircut & Beard Trim — Rs. 999",
  cta_text: "Book now",
  image_url: null,
  action_route: "book" as const,
  is_active: true,
  starts_at: null,
  ends_at: null,
  updated_at: "2026-12-06T00:00:00Z",
};
const BANNERS = [
  { id: "b1", image_url: "https://cdn.test/1.jpg", image_url_desktop: null, label: "First", action_route: "book" as const, sort_order: 1, is_active: true },
  { id: "b2", image_url: "https://cdn.test/2.jpg", image_url_desktop: null, label: "Second", action_route: "shop" as const, sort_order: 2, is_active: true },
];

const img = (name = "a.jpg", type = "image/jpeg", size = 1000) => new File([new Uint8Array(size)], name, { type });

beforeEach(() => {
  calls.length = 0;
  uploads.length = 0;
  failWrites = null;
});

describe("admin home popup form", () => {
  it("saves edited title, body, button text, destination and the on/off toggle to home_popup", async () => {
    render(<HomeContentAdmin initialPopup={POPUP} initialBanners={[]} />);
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Winter care week" } });
    fireEvent.change(screen.getByLabelText("Body text"), { target: { value: "New body" } });
    fireEvent.change(screen.getByLabelText("Button text"), { target: { value: "Shop now" } });
    fireEvent.change(screen.getByLabelText("Button opens"), { target: { value: "shop" } });
    fireEvent.click(screen.getByLabelText("Popup on"));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save popup" })));

    expect(calls).toEqual([
      {
        table: "home_popup",
        op: "update",
        eq: ["id", "p1"],
        payload: { title: "Winter care week", body: "New body", cta_text: "Shop now", action_route: "shop", is_active: false, image_url: null },
      },
    ]);
    expect(screen.getByRole("status")).toHaveTextContent("The popup is off");
  });

  it("inserts a row when none exists yet", async () => {
    render(<HomeContentAdmin initialPopup={null} initialBanners={[]} />);
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Hello" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save popup" })));
    expect(calls[0]).toMatchObject({ table: "home_popup", op: "insert", payload: { title: "Hello", cta_text: "Book now", action_route: "book" } });
  });

  it("refuses an empty title without writing", async () => {
    render(<HomeContentAdmin initialPopup={{ ...POPUP, title: "" }} initialBanners={[]} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save popup" })));
    expect(calls).toHaveLength(0);
    expect(screen.getByRole("status")).toHaveTextContent("Title is required");
  });

  it("uploads an optional image to home-media and saves its public URL", async () => {
    render(<HomeContentAdmin initialPopup={POPUP} initialBanners={[]} />);
    await act(async () => fireEvent.change(screen.getByLabelText("Upload popup image"), { target: { files: [img("p.png", "image/png")] } }));
    expect(uploads[0]).toMatch(/^popup\/.+\.png$/);
    expect(screen.getByAltText("Popup image")).toHaveAttribute("src", expect.stringContaining("https://cdn.test/home-media/popup/"));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save popup" })));
    expect((calls[0].payload as any).image_url).toMatch(/^https:\/\/cdn\.test\/home-media\/popup\//);
  });

  it("rejects a non-image or oversize file before uploading", async () => {
    render(<HomeContentAdmin initialPopup={POPUP} initialBanners={[]} />);
    await act(async () => fireEvent.change(screen.getByLabelText("Upload popup image"), { target: { files: [img("x.gif", "image/gif")] } }));
    expect(uploads).toHaveLength(0);
    expect(screen.getByRole("status")).toHaveTextContent("JPG, PNG or WebP");
  });

  it("shows the database's refusal (e.g. not an admin) instead of claiming success", async () => {
    failWrites = "new row violates row-level security policy";
    render(<HomeContentAdmin initialPopup={POPUP} initialBanners={[]} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save popup" })));
    expect(screen.getByRole("status")).toHaveTextContent("Not saved: new row violates row-level security policy");
  });
});

describe("admin banner manager", () => {
  it("reorders: moving the second banner up swaps both sort_orders", async () => {
    render(<HomeContentAdmin initialPopup={POPUP} initialBanners={BANNERS} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Move Second up" })));
    const rows = screen.getAllByTestId("banner-row");
    expect(rows[0]).toContainElement(screen.getByDisplayValue("Second"));
    expect(calls).toEqual(
      expect.arrayContaining([
        { table: "home_banners", op: "update", payload: { sort_order: 1 }, eq: ["id", "b2"] },
        { table: "home_banners", op: "update", payload: { sort_order: 2 }, eq: ["id", "b1"] },
      ]),
    );
  });

  it("activate/deactivate writes is_active", async () => {
    render(<HomeContentAdmin initialPopup={POPUP} initialBanners={BANNERS} />);
    const [firstLive] = screen.getAllByLabelText("Live");
    await act(async () => fireEvent.click(firstLive));
    expect(calls).toEqual([{ table: "home_banners", op: "update", payload: { is_active: false }, eq: ["id", "b1"] }]);
    expect(firstLive).not.toBeChecked();
  });

  it("uploads a new banner and inserts it live at the end", async () => {
    render(<HomeContentAdmin initialPopup={POPUP} initialBanners={BANNERS} />);
    fireEvent.change(screen.getByLabelText("Label"), { target: { value: "Winter care" } });
    fireEvent.change(screen.getByLabelText("Phone image (9:5, required)"), { target: { files: [img("w.jpg")] } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Add banner" })));
    expect(uploads).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      table: "home_banners",
      op: "insert",
      payload: { label: "Winter care", action_route: "book", sort_order: 3, is_active: true, image_url_desktop: null },
    });
    await waitFor(() => expect(screen.getAllByTestId("banner-row")).toHaveLength(3));
  });

  it("will not add a banner without a phone image", async () => {
    render(<HomeContentAdmin initialPopup={POPUP} initialBanners={[]} />);
    fireEvent.change(screen.getByLabelText("Label"), { target: { value: "No image" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Add banner" })));
    expect(calls).toHaveLength(0);
    expect(screen.getByRole("status")).toHaveTextContent("Choose the phone image");
  });
});
