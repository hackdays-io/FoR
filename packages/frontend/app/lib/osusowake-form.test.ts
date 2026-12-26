import { describe, expect, it } from "vitest";
import { buildOsusowakeFormUrl } from "./osusowake-form";

const TEMPLATE =
  "https://docs.google.com/forms/d/e/xxxx/viewform?usp=pp_url&entry.123={recipient}";

describe("buildOsusowakeFormUrl", () => {
  it("支払先を事前入力した URL を返す", () => {
    expect(buildOsusowakeFormUrl(TEMPLATE, "alice")).toBe(
      "https://docs.google.com/forms/d/e/xxxx/viewform?usp=pp_url&entry.123=alice",
    );
  });

  it.each([
    "うちだ",
    "Uchida na",
    "a&entry.9=b",
    "$&",
  ])("%s を URL エンコードして埋め込む", (recipient) => {
    const url = new URL(buildOsusowakeFormUrl(TEMPLATE, recipient));
    expect(url.searchParams.get("entry.123")).toBe(recipient);
    expect([...url.searchParams.keys()]).toEqual(["usp", "entry.123"]);
  });

  it.each([
    [undefined, "alice"],
    ["", "alice"],
    [TEMPLATE, undefined],
    [TEMPLATE, ""],
  ])("テンプレートか支払先が無ければ事前入力なしの URL を返す", (template, recipient) => {
    const url = new URL(buildOsusowakeFormUrl(template, recipient));
    expect(url.pathname).toMatch(/\/viewform$/);
    expect(url.search).toBe("");
  });
});
