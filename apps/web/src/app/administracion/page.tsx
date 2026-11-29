"use client";
import { useEffect, useState } from "react";
import { platform } from "@/lib/platform-api";
import { PlatformShell, cardClass, buttonClass, inputClass } from "@/components/platform/shell";

type PendingProduct = {
  id: string; name: string; description: string | null; category: string;
  price: string | number; originalPrice: string | number; quantity: number; unit: string;
  dateType: string | null; expirationDate: string | null; storageCondition: string | null;
  batchNumber: string | null; safetyNotes: string | null; reviewStatus: string;
  business: { name: string; city: string; owner: { name: string } };
};
type ApprovedProduct = {id:string;name:string;price:string|number;quantity:number;publishedAt:string|null;business:{name:string}};
type PendingFoundation = { id:string;name:string;city:string;contactEmail:string;owner:{name:string} };
type Review = { id:string;status:string;reason:string|null;createdAt:string;
  product:{name:string};reviewer:{name:string} };
type Impact = Record<string,number>;
type Decision={kind:"approve"|"reject"|"withdraw"|"foundation";id:string;name:string};
const money=(v:string|number)=>Number(v).toLocaleString("es-CO",{style:"currency",currency:"COP",maximumFractionDigits:0});

export default function AdministrationPage(){
  const [pending,setPending]=useState<PendingProduct[]>([]);
  const [approved,setApproved]=useState<ApprovedProduct[]>([]);
  const [foundations,setFoundations]=useState<PendingFoundation[]>([]);
  const [reviews,setReviews]=useState<Review[]>([]);
  const [impact,setImpact]=useState<Impact|null>(null);
  const [status,setStatus]=useState<"loading"|"ready"|"unauthorized"|"error">("loading");
  const [error,setError]=useState("");
  const [success,setSuccess]=useState("");
  const [reload,setReload]=useState(0);
  const [decision,setDecision]=useState<Decision|null>(null);
  const [reason,setReason]=useState("");
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    let active=true;
    async function load(){
      try{
        const [p,a,f,r,i]=await Promise.all([
          platform<PendingProduct[]>("admin/products/pending"),
          platform<ApprovedProduct[]>("admin/products/approved"),
          platform<PendingFoundation[]>("admin/foundations/pending"),
          platform<Review[]>("admin/reviews"),
          platform<Impact>("admin/impact"),
        ]);
        if(active){setPending(p);setApproved(a);setFoundations(f);setReviews(r);setImpact(i);setStatus("ready");setError("");}
      }catch(e){
        if(active){
          const message=e instanceof Error?e.message:"Error de conexión.";
          setError(message);
          setStatus(/permisos|sesión|Inicia sesión/.test(message)?"unauthorized":"error");
        }
      }
    }
    void load();return()=>{active=false};
  },[reload]);
  async function submit(){
    if(!decision||busy)return;
    if(decision.kind!=="approve"&&decision.kind!=="foundation"&&
      (reason.trim().length<5||reason.length>1000)){
      setError("Debes indicar un motivo de entre 5 y 1000 caracteres.");return;
    }
    setBusy(true);setError("");setSuccess("");
    try{
      const route=decision.kind==="foundation"
        ?"admin/foundations/"+decision.id+"/verify"
        :"admin/products/"+decision.id+"/"+decision.kind;
      await platform(route,"PATCH",
        decision.kind==="approve"||decision.kind==="foundation"?{}:{reason:reason.trim()});
      setSuccess("La operación se completó y quedó registrada.");
      setDecision(null);setReason("");setStatus("loading");setReload(n=>n+1);
    }catch(e){setError(e instanceof Error?e.message:"No se completó la operación.");}
    finally{setBusy(false);}
  }
  function start(kind:Decision["kind"],id:string,name:string){
    setError("");setDecision({kind,id,name});setReason("");
  }
  return <PlatformShell title="Administración y revisión" description="Área exclusiva del rol ADMIN. Toda decisión requiere comprobaciones del backend y queda registrada en un historial de auditoría.">
    {status==="loading"&&<p role="status">Comprobando permisos y cargando solicitudes...</p>}
    {error&&<p role="alert" className="mb-6 rounded-xl bg-red-50 p-4 text-red-700">{error}</p>}
    {status==="unauthorized"&&<p className={cardClass}>Acceso restringido. Usa una cuenta autorizada de administración.</p>}
    {status==="error"&&<button className={buttonClass} onClick={()=>{setStatus("loading");setReload(n=>n+1);}}>Reintentar</button>}
    {status==="ready"&&<>
      {impact&&<section className="mb-12 grid gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {Object.entries(impact).map(([name,value])=><div key={name} className={cardClass}>
          <p className="break-words text-xs text-[#68786D]">{name}</p><p className="mt-2 text-3xl font-black">{value}</p>
        </div>)}
      </section>}
      {success&&<p role="status" className="mb-5 rounded-xl bg-green-50 p-4 text-green-800">{success}</p>}
      <section className="mb-12"><h2 className="mb-5 text-2xl font-black">Productos pendientes ({pending.length})</h2>
        {pending.length===0&&<p className={cardClass}>No hay productos pendientes.</p>}
        <div className="grid gap-5 lg:grid-cols-2">
          {pending.map(p=><article key={p.id} className={cardClass}>
            <p className="text-xs font-semibold text-[#68786D]">{p.category} · {p.business.city}</p>
            <h3 className="mt-2 text-xl font-black">{p.name}</h3>
            <p className="mt-2 text-sm">{p.description}</p>
            <p className="mt-3 text-sm">🏪 {p.business.name} · {p.business.owner.name}</p>
            <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
              <div><dt>Oferta</dt><dd className="font-bold">{money(p.price)}</dd></div>
              <div><dt>Precio original</dt><dd className="font-bold">{money(p.originalPrice)}</dd></div>
              <div><dt>Cantidad</dt><dd className="font-bold">{p.quantity} {p.unit}</dd></div>
              <div><dt>Tipo de fecha</dt><dd className="font-bold">{p.dateType??"Sin registrar"}</dd></div>
              <div><dt>Fecha</dt><dd className="font-bold">{p.expirationDate?.slice(0,10)??"No aplica"}</dd></div>
              <div><dt>Conservación</dt><dd className="font-bold">{p.storageCondition??"Sin registrar"}</dd></div>
              <div><dt>Lote</dt><dd className="break-all font-bold">{p.batchNumber??"Sin lote"}</dd></div>
            </dl>
            {p.safetyNotes&&<p className="mt-4 whitespace-pre-wrap text-sm">{p.safetyNotes}</p>}
            <div className="mt-6 flex flex-wrap gap-3">
              <button className={buttonClass} onClick={()=>start("approve",p.id,p.name)}>Revisar aprobación</button>
              <button className="rounded-full border border-red-300 px-5 py-3 text-sm font-bold text-red-700"
                onClick={()=>start("reject",p.id,p.name)}>No aprobar</button>
            </div>
          </article>)}
        </div>
      </section>
      <section className="mb-12"><h2 className="mb-5 text-2xl font-black">Fundaciones pendientes ({foundations.length})</h2>
        <div className="grid gap-4 md:grid-cols-2">{foundations.map(f=><article key={f.id} className={cardClass}>
          <h3 className="font-black">{f.name}</h3><p className="mt-2 text-sm">{f.city} · {f.owner.name}</p>
          <p className="mt-2 break-all text-sm">{f.contactEmail}</p>
          <button className={"mt-5 "+buttonClass} onClick={()=>start("foundation",f.id,f.name)}>Verificar fundación</button>
        </article>)}</div>
        {foundations.length===0&&<p className={cardClass}>No hay solicitudes de fundaciones.</p>}
      </section>
      <section className="mb-12"><h2 className="mb-5 text-2xl font-black">Productos publicados ({approved.length})</h2>
        <div className="grid gap-4 md:grid-cols-2">{approved.map(p=><article key={p.id} className={cardClass}>
          <h3 className="font-black">{p.name}</h3><p className="mt-2 text-sm">{p.business.name} · {money(p.price)} · {p.quantity} disponibles</p>
          <button className="mt-5 rounded-full border border-red-300 px-5 py-3 text-sm font-bold text-red-700"
            onClick={()=>start("withdraw",p.id,p.name)}>Retirar publicación</button>
        </article>)}</div>
      </section>
      <section><h2 className="mb-5 text-2xl font-black">Historial de revisiones</h2>
        <div className="space-y-3">{reviews.map(r=><article key={r.id} className={cardClass}>
          <p className="font-bold">{r.product.name} · {r.status}</p>
          <p className="mt-1 text-sm">{r.reviewer.name} · {new Date(r.createdAt).toLocaleString("es-CO")}</p>
          {r.reason&&<p className="mt-2 text-sm">{r.reason}</p>}
        </article>)}</div>
      </section>
    </>}
    {decision&&<section aria-label="Confirmar decisión" className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4">
      <div className="w-full max-w-lg rounded-3xl bg-white p-7 shadow-xl">
        <h2 className="text-2xl font-black">Confirmar decisión</h2>
        <p className="mt-4 text-sm">Producto u organización: <strong>{decision.name}</strong></p>
        <p className="mt-3 text-sm">Acción: <strong>{decision.kind}</strong>. El sistema registrará esta decisión.</p>
        {decision.kind!=="approve"&&decision.kind!=="foundation"&&<>
          <label className="mt-5 block text-sm font-bold" htmlFor="reason">Motivo de la decisión</label>
          <textarea id="reason" rows={4} maxLength={1000} className={inputClass}
            value={reason} onChange={e=>setReason(e.target.value)}/>
        </>}
        <div className="mt-6 flex flex-wrap gap-3">
          <button className={buttonClass} disabled={busy} onClick={()=>void submit()}>{busy?"Procesando...":"Confirmar"}</button>
          <button disabled={busy} className="rounded-full border border-[#DCEBDD] px-5 py-3 text-sm"
            onClick={()=>setDecision(null)}>Cancelar</button>
        </div>
      </div>
    </section>}
  </PlatformShell>;
}
