import { describe, expect, it } from "vitest";

import { NOTIFICATION_COPY } from "../../src/lib/push/notification-copy";

describe("notification footer copy", () => {
  it("keeps every user-facing notification string in English", () => {
    expect(NOTIFICATION_COPY).toEqual({
      enable: "Turn on notifications",
      disable: "Turn off notifications",
      pending: "Updating notifications",
      denied: "Permission denied",
      enabled: "Notifications enabled",
      disabled: "Notifications turned off",
      failed: "Could not update notifications",
      unsupported: "Notifications are not supported on this device",
      iosInstall: "On iPhone, add Ocean State to the Home Screen, then turn on notifications.",
    });

    for (const value of Object.values(NOTIFICATION_COPY)) {
      expect(value).not.toMatch(/[áéíóúñÁÉÍÓÚÑ]|Activar|notificaciones|Permiso|Listo/);
    }
  });
});
