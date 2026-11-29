export type ApiError = { message?: string };
export async function platform<T>(
  path: string,
  method: "GET" | "POST" | "PATCH" = "GET",
  payload?: Record<string, unknown>,
): Promise<T> {
  const response = await fetch("/api/platform/" + path, {
    method,
    cache: "no-store",
    credentials: "same-origin",
    ...(payload ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) } : {}),
    ...(method !== "GET" && !payload
      ? { headers: { "Content-Type": "application/json" }, body: "{}" }
      : {}),
  });
  const data: unknown = await response.json();
  if (!response.ok) {
    const error = data as ApiError;
    throw new Error(typeof error?.message === "string" ? error.message
      : response.status === 401 ? "Inicia sesión para continuar."
      : response.status === 403 ? "No tienes permisos para esta operación."
      : "No fue posible completar la operación.");
  }
  return data as T;
}

export type ProductMini = { id: string; name: string; unit: string;
  price: string | number; quantity: number; business?: { name: string } };
export type Reservation = {
  id: string; quantity: number; totalPrice: string; status: string; expiresAt: string;
  pickupCode?: string | null; createdAt: string;
  product: { id: string; name: string; unit?: string; business?: {
    name: string; address?: string; city?: string } };
  consumer?: { id: string; name: string };
};
export type Foundation = { id: string; name: string; city: string;
  contactEmail: string; verified?: boolean };
export type Donation = { id: string; status: string; quantity: number; createdAt: string;
  foundation: { id: string; name: string };
  product: { id: string; name: string; unit: string; business?: { name: string; ownerId: string } } };
