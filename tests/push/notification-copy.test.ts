import { describe, expect, it } from "vitest";

import { NOTIFICATION_COPY } from "../../src/lib/push/notification-copy";

describe("notification footer copy", () => {
  it("keeps every user-facing notification string in English", () => {
    expect(NOTIFICATION_COPY).toEqual({
      enable: "Enable notifications",
      pending: "Enabling notifications",
      denied: "Permission denied",
      enabled: "Notifications enabled",
      failed: "Could not enable notifications",
    });

    for (const value of Object.values(NOTIFICATION_COPY)) {
      expect(value).not.toMatch(/[áéíóúñÁÉÍÓÚÑ]|Activar|notificaciones|Permiso|Listo/);
    }
  });
});
