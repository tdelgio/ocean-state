export const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export function jsonNoStore(body: unknown, init: { status?: number } = {}) {
  return Response.json(body, {
    status: init.status,
    headers: NO_STORE_HEADERS,
  });
}
