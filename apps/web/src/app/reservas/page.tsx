"use client";
import { useEffect, useState } from "react";
import { platform, type Reservation } from "@/lib/platform-api";
import { PlatformShell, cardClass, buttonClass, inputClass } from "@/components/platform/shell";

export default function ReservationsPage() {
  const [mine, setMine] = useState<Reservation[]>([]);
  const [business, setBusiness] = useState<Reservation[]>([]);
  const [codes, setCodes] = useState<Record<string,string>>({});
  const [error,setError] = useState("");
  const [busy,setBusy] = useState("");
  const [loading,setLoading] = useState(true);
  const [reload,setReload] = useState(0);

  useEffect(() => {
    let active=true;
    async function load(){
      try {
        const [my,shop] = await Promise.all([
          platform<Reservation[]>("reservations/mine"),
          platform<Reservation[]>("reservations/business"),
        ]);
        if(active){setMine(my);setBusiness(shop);setError("");}
      } catch(e){if(active)setError(e instanceof Error?e.message:"Error de conexión.");}
      finally{if(active)setLoading(false);}
    }
    void load();return()=>{active=false};
  },[reload]);

  async function action(id:string,kind:"cancel"|"collect"){
    setBusy(id);setError("");
    try{
      if(kind==="collect"&&!/^[A-F0-9]{12}$/i.test(codes[id]??"")){
        throw new Error("Introduce el código de 12 caracteres del consumidor.");
      }
      await platform("reservations/"+id+"/"+kind,"PATCH",
        kind==="collect"?{code:codes[id].trim().toUpperCase()}:{});
      setReload(n=>n+1);
    }catch(e){setError(e instanceof Error?e.message:"No se completó la operación.");}
    finally{setBusy("");}
  }
  return <PlatformShell title="Mis reservas" description="Consulta tus reservas de alimentos y confirma las recogidas de tu establecimiento. No hay pagos en línea.">
    {loading && <p role="status">Cargando reservas...</p>}
    {error && <p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-red-700">{error}</p>}
    <div className="grid gap-8 lg:grid-cols-2">
      <section><h2 className="mb-4 text-2xl font-black">Como consumidor</h2>
        {mine.length===0 && !loading && <p className={cardClass}>Todavía no tienes reservas.</p>}
        <div className="space-y-4">{mine.map(r=><article key={r.id} className={cardClass}>
          <h3 className="text-lg font-bold">{r.product.name}</h3>
          <p className="mt-2 text-sm text-[#68786D]">{r.product.business?.name} · {r.product.business?.address} · {r.product.business?.city}</p>
          <p className="mt-2">Cantidad: {r.quantity} · Total: {Number(r.totalPrice).toLocaleString("es-CO")} COP</p>
          <p className="mt-2 text-sm font-bold">Estado: {r.status}</p>
          <p className="mt-2 text-xs text-[#68786D]">Plazo de recogida hasta: {new Date(r.expiresAt).toLocaleString("es-CO")}</p>
          {r.pickupCode && <p className="mt-2 rounded-xl bg-[#EAF1E4] p-3 font-mono text-xl font-bold">Código: {r.pickupCode}</p>}
          {r.status==="RESERVED" && <button className={buttonClass} disabled={busy===r.id} onClick={()=>void action(r.id,"cancel")}>Cancelar reserva</button>}
        </article>)}</div>
      </section>
      <section><h2 className="mb-4 text-2xl font-black">Como establecimiento</h2>
        {business.length===0 && !loading && <p className={cardClass}>No hay reservas de tus productos.</p>}
        <div className="space-y-4">{business.map(r=><article key={r.id} className={cardClass}>
          <h3 className="text-lg font-bold">{r.product.name}</h3>
          <p className="mt-2 text-sm">Persona: {r.consumer?.name} · Cantidad: {r.quantity}</p>
          <p className="mt-2 text-sm font-bold">Estado: {r.status}</p>
          <p className="mt-2 text-xs text-[#68786D]">Plazo de recogida hasta: {new Date(r.expiresAt).toLocaleString("es-CO")}</p>
          {r.status==="RESERVED" && <>
            <label className="mt-4 block text-sm font-semibold" htmlFor={"code-"+r.id}>Código presentado al recoger</label>
            <input id={"code-"+r.id} className={inputClass} maxLength={12} autoComplete="off"
              value={codes[r.id]??""} onChange={e=>setCodes(prev=>({...prev,[r.id]:e.target.value}))}/>
            <div className="mt-3 flex flex-wrap gap-2">
              <button className={buttonClass} disabled={busy===r.id} onClick={()=>void action(r.id,"collect")}>Confirmar entrega</button>
              <button className="rounded-full border border-red-300 px-5 py-3 text-sm font-bold text-red-700" disabled={busy===r.id} onClick={()=>void action(r.id,"cancel")}>Cancelar</button>
            </div>
          </>}
        </article>)}</div>
      </section>
    </div>
  </PlatformShell>;
}
