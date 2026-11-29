import { NextRequest, NextResponse } from "next/server";

const API_BASE_URL = process.env.API_BASE_URL ?? "http://127.0.0.1:3001";
const UUID = "[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}";
const PUBLIC_GET = [
  /^foundations$/, /^analytics\/impact$/, /^locations\/nearby$/,
];
const ALLOWED: Record<string, RegExp[]> = {
  GET: [
    ...PUBLIC_GET, /^reservations\/(mine|business)$/,
    /^foundations\/mine$/, /^donations\/mine$/,
    /^notifications\/mine$/, /^analytics\/business$/,
    /^admin\/products\/pending$/, /^admin\/products\/approved$/, /^admin\/reviews$/, /^admin\/foundations\/pending$/,
    /^admin\/impact$/,
  ],
  POST: [/^reservations$/, /^foundations$/, /^donations$/],
  PATCH: [
    new RegExp("^reservations/" + UUID + "/(cancel|collect)$"),
    new RegExp("^donations/" + UUID + "/(accept|collect|cancel)$"),
    new RegExp("^notifications/" + UUID + "/read$"),
    new RegExp("^locations/businesses/" + UUID + "$"),
    new RegExp("^admin/products/" + UUID + "/(approve|reject|withdraw)$"),
    new RegExp("^admin/foundations/" + UUID + "/verify$"),
  ],
};

type RouteContext = { params: Promise<{ segments: string[] }> };

function json(body: unknown, status: number) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

async function handle(request: NextRequest, context: RouteContext, method: "GET" | "POST" | "PATCH") {
  const { segments } = await context.params;
  const path = segments.join("/");
  if (!ALLOWED[method].some((pattern) => pattern.test(path))) {
    return json({ message: "Ruta no permitida." }, 404);
  }

  if (method !== "GET" && request.headers.get("origin") !== request.nextUrl.origin) {
    return json({ message: "Origen no autorizado." }, 403);
  }

  const isPublic = method === "GET" && PUBLIC_GET.some((pattern) => pattern.test(path));
  const token = request.cookies.get("alimenta_session")?.value;
  if (!isPublic && !token) {
    return json({ message: "Debes iniciar sesión." }, 401);
  }

  let body: string | undefined;
  if (method !== "GET") {
    if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
      return json({ message: "Se requiere JSON." }, 415);
    }
    try {
      const raw = await request.text();
      if (raw.length > 8192) return json({ message: "Solicitud demasiado grande." }, 413);
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        return json({ message: "Datos inválidos." }, 400);
      }
      body = JSON.stringify(parsed);
    } catch {
      return json({ message: "JSON inválido." }, 400);
    }
  }

  try {
    const upstream = await fetch(
      API_BASE_URL + "/" + path + (method === "GET" ? request.nextUrl.search : ""),
      {
        method, cache: "no-store", signal: AbortSignal.timeout(10000),
        headers: {
          Accept: "application/json",
          ...(token && !isPublic ? { Authorization: "Bearer " + token } : {}),
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        },
        ...(body !== undefined ? { body } : {}),
      },
    );
    let result: unknown;
    try { result = await upstream.json(); }
    catch { return json({ message: "Respuesta no válida del servicio." }, 502); }
    if (upstream.status >= 500) return json({ message: "Servicio no disponible." }, 502);
    return json(result, upstream.status);
  } catch {
    return json({ message: "No fue posible conectar con la API." }, 503);
  }
}

export function GET(request: NextRequest, context: RouteContext) {
  return handle(request, context, "GET");
}

export function POST(request: NextRequest, context: RouteContext) {
  return handle(request, context, "POST");
}

export function PATCH(request: NextRequest, context: RouteContext) {
  return handle(request, context, "PATCH");
}
