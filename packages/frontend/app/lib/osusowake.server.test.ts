import { expect, it } from "vitest";
import { parseSheetTimestamp } from "./osusowake.server";

it("シートの日時をサーバーのタイムゾーンに関係なく JST として読む", () => {
  expect(parseSheetTimestamp("2026/12/26 8:05:00")).toBe(
    Date.parse("2026-12-26T08:05:00+09:00"),
  );
  expect(parseSheetTimestamp("")).toBeNull();
});
