import { describe, it, expect } from "vitest";
import { databaseUrlFromDataApiUrl } from "./url";

describe("databaseUrlFromDataApiUrl", () => {
  it("strips the .apirest. host label and the /rest/v1 path", () => {
    const dataApi =
      "https://ep-xxx.apirest.c-6.ap-southeast-1.aws.neon.tech/neondb/rest/v1";
    expect(databaseUrlFromDataApiUrl(dataApi)).toBe(
      "https://ep-xxx.c-6.ap-southeast-1.aws.neon.tech/neondb",
    );
  });

  it("handles a trailing slash on /rest/v1", () => {
    const dataApi =
      "https://ep-xxx.apirest.c-6.ap-southeast-1.aws.neon.tech/neondb/rest/v1/";
    expect(databaseUrlFromDataApiUrl(dataApi)).toBe(
      "https://ep-xxx.c-6.ap-southeast-1.aws.neon.tech/neondb",
    );
  });

  it("leaves a non-apirest URL unchanged", () => {
    const db = "https://ep-xxx.c-6.ap-southeast-1.aws.neon.tech/neondb";
    expect(databaseUrlFromDataApiUrl(db)).toBe(db);
  });
});
