jest.mock("@react-pdf/renderer", () => ({
  Document: ({ children }: { children: unknown }) => children,
  Page: ({ children }: { children: unknown }) => children,
  Text: ({ children }: { children: unknown }) => children,
  View: ({ children }: { children: unknown }) => children,
  StyleSheet: { create: <T,>(styles: T): T => styles },
  renderToBuffer: jest.fn(async () => Buffer.from("%PDF-1.4\n")),
}));

import { renderToBuffer } from "@react-pdf/renderer";

import { appNavigation, isNavSubGroup } from "@/config/app-navigation";
import { resolveRouteTitle } from "@/config/route-titles";
import { mySalesStatusText } from "@/features/reports/lib/my-sales-status";
import { renderMySalesPdf } from "@/features/reports/services/my-sales-pdf";

describe("My Sales report", () => {
  it("is wired in navigation and route titles", () => {
    const reportsGroup = appNavigation.find(
      (entry) => entry.type === "group" && entry.label === "Reports",
    );
    expect(reportsGroup?.type).toBe("group");
    if (!reportsGroup || reportsGroup.type !== "group") return;

    const salesSubGroup = reportsGroup.items.find(
      (item) => isNavSubGroup(item) && item.label === "Sales",
    );
    expect(salesSubGroup && isNavSubGroup(salesSubGroup)).toBe(true);
    if (!salesSubGroup || !isNavSubGroup(salesSubGroup)) return;

    const mySalesLink = salesSubGroup.items.find(
      (link) => link.href === "/reports/my-sales",
    );
    expect(mySalesLink).toEqual(
      expect.objectContaining({
        href: "/reports/my-sales",
        label: "My sales",
        anyPermissions: ["reports.view", "sales.create"],
      }),
    );
    expect(resolveRouteTitle("/reports/my-sales")).toBe("My sales");
  });

  it("maps status codes including Official Delete", () => {
    expect(
      mySalesStatusText({
        statusCode: "SLD",
        hasCompletedReturn: false,
        replacementTransacted: false,
      }),
    ).toBe("Sold");
    expect(
      mySalesStatusText({
        statusCode: "RSV",
        hasCompletedReturn: false,
        replacementTransacted: false,
      }),
    ).toBe("Reserve Sold");
    expect(
      mySalesStatusText({
        statusCode: "OFS",
        hasCompletedReturn: false,
        replacementTransacted: false,
      }),
    ).toBe("Official Sold");
    expect(
      mySalesStatusText({
        statusCode: "OFD",
        hasCompletedReturn: false,
        replacementTransacted: false,
      }),
    ).toBe("Official Delete");
    expect(
      mySalesStatusText({
        statusCode: "SLD",
        hasCompletedReturn: true,
        replacementTransacted: false,
      }),
    ).toBe("Returned");
    expect(
      mySalesStatusText({
        statusCode: "SLD",
        hasCompletedReturn: true,
        replacementTransacted: true,
      }),
    ).toBe("Replaced");
  });

  it("passes the My Sales document to renderToBuffer", async () => {
    const buffer = await renderMySalesPdf({
      branchName: "ABENSON AYALA CEBU",
      generatedBy: "Ada Lovelace",
      generatedAt: "2026-12-14 10:00",
      salesPeriod: "2026-12-01 to 2026-12-14",
      lines: [
        [
          "Sold",
          "2026-12-10",
          "Jane Doe",
          "ABENSON AYALA CEBU",
          "PS One",
          "BrandX",
          "32STV101",
          "SN-1001",
          "10023",
          "VSO-1",
          "12,500.00",
          "CASH",
          "SOLO",
          "PICKUP",
        ],
      ],
      totals: [
        ["32STV101", "1", "12,500.00", "12,500.00"],
        ["TOTAL", "1", "12,500.00", "12,500.00"],
      ],
    });

    expect(renderToBuffer).toHaveBeenCalledTimes(1);
    expect(buffer.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  });
});
