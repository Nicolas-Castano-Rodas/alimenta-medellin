"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { platform, type Reservation } from "@/lib/platform-api";

export default function ReserveProductButton({
  productId, stock, unit,
}: { productId: string; stock: number; unit: string }) {
  const [quantity, setQuantity] = useState("1");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [pickupCode, setPickupCode] = useState("");
  const router = useRouter();

  async function reserve() {
    setError("");
    const amount = Number(quantity);
    if (!Number.isInteger(amount) || amount < 1 || amount > Math.min(100, stock)) {
      setError("Introduce una cantidad válida.");
      return;
    }
    setBusy(true);
    try {
      const reservation = await platform<Reservation>("reservations", "POST", {
        productId, quantity: amount,
      });
      setPickupCode(reservation.pickupCode ?? "");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos reservar.");
    } finally { setBusy(false); }
  }

  return <section className="mt-8 rounded-3xl border border-[#DCEBDD] bg-[#F1F6ED] p-6">
    <h2 className="text-xl font-black">Reservar alimento para recoger</h2>
    <p className="mt-2 text-sm text-[#68786D]">
      Reserva sin pago en línea. Coordina la recogida con el establecimiento;
      presenta tu código únicamente al entregar el producto.
    </p>
    {!pickupCode ? <>
      <label className="mb-2 mt-5 block text-sm font-bold" htmlFor="reserve-quantity">
        Cantidad ({unit})
      </label>
      <input id="reserve-quantity" type="number" min="1" max={Math.min(100,stock)}
        step="1" value={quantity} onChange={(e)=>setQuantity(e.target.value)}
        className="w-36 rounded-xl border border-[#D3DFD2] p-3"/>
      <button onClick={()=>void reserve()} disabled={busy || stock<=0}
        className="ml-3 rounded-full bg-[#123B2C] px-6 py-3 font-bold text-white disabled:opacity-50">
        {busy ? "Reservando..." : "Confirmar reserva"}
      </button>
    </> : <div role="status" className="mt-5 rounded-xl bg-white p-5">
      <p className="text-sm font-bold">Reserva registrada</p>
      <p className="mt-2 text-2xl font-black tracking-widest">{pickupCode}</p>
      <p className="mt-2 text-sm">Consulta este código nuevamente en Mis reservas.</p>
      <Link href="/reservas" className="mt-4 inline-block text-sm font-bold underline">Ir a mis reservas</Link>
    </div>}
    {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
  </section>;
}
