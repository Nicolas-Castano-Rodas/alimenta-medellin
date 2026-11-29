"use client";
import { useEffect, useState, type FormEvent } from "react";
import { platform, type Donation, type Foundation, type ProductMini } from "@/lib/platform-api";
import { PlatformShell, cardClass, buttonClass, inputClass } from "@/components/platform/shell";

export default function DonationsPage() {
  const [donations,setDonations]=useState<Donation[]>([]);
  const [foundations,setFoundations]=useState<Foundation[]>([]);
  const [products,setProducts]=useState<ProductMini[]>([]);
  const [myFoundation,setMyFoundation]=useState<Foundation|null>(null);
  const [userId,setUserId]=useState("");
  const [form,setForm]=useState({productId:"",foundationId:"",quantity:"1"});
  const [reload,setReload]=useState(0);
  const [error,setError]=useState("");
  const [success,setSuccess]=useState("");
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    let mounted=true;
    async function load(){
      const [ds,fs,ps,mf,profile]=await Promise.all([
        platform<Donation[]>("donations/mine").catch(()=>[]),
        platform<Foundation[]>("foundations").catch(()=>[]),
        fetch("/api/panel/products",{cache:"no-store"}).then(r=>r.ok?r.json() as Promise<ProductMini[]>:[]).catch(()=>[]),
        platform<Foundation | null>("foundations/mine").catch(()=>null),
        fetch("/api/auth/me",{cache:"no-store"}).then(r=>r.ok?r.json() as Promise<{user?:{id:string}}>:null).catch(()=>null),
      ]);
      if(mounted){setDonations(ds);setFoundations(fs);setProducts(ps);setMyFoundation(mf);
        setUserId(profile?.user?.id??"");}
    }
    void load();return()=>{mounted=false};
  },[reload]);

  async function offer(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setBusy(true);setError("");setSuccess("");
    try{
      const qty=Number(form.quantity);
      if(!Number.isInteger(qty)||qty<1||qty>100000) throw new Error("Cantidad inválida.");
      await platform("donations","POST",{productId:form.productId,foundationId:form.foundationId,quantity:qty});
      setSuccess("Oferta de donación registrada. Espera la respuesta de la fundación.");
      setReload(n=>n+1);
    }catch(e){setError(e instanceof Error?e.message:"No fue posible ofrecer.");}
    finally{setBusy(false);}
  }
  async function change(id:string,action:"accept"|"collect"|"cancel"){
    setBusy(true);setError("");setSuccess("");
    try{
      await platform("donations/"+id+"/"+action,"PATCH",{});
      setSuccess("Estado de la donación actualizado.");setReload(n=>n+1);
    }catch(e){setError(e instanceof Error?e.message:"No se pudo actualizar.");}
    finally{setBusy(false);}
  }
  const available=products.filter(p=>p.quantity>0&&"active" in p&&p.active===true);
  return <PlatformShell title="Donaciones de alimentos" description="Ofrece excedentes aprobados a fundaciones verificadas, acepta ofertas o confirma entregas. La plataforma registra movimientos; no certifica la inocuidad.">
    {error&&<p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-red-700">{error}</p>}
    {success&&<p role="status" className="mb-5 rounded-xl bg-green-50 p-4 text-green-800">{success}</p>}
    <div className="grid gap-8 lg:grid-cols-2">
      <section><h2 className="mb-4 text-2xl font-black">Ofrecer alimentos</h2>
        <form onSubmit={e=>void offer(e)} className={cardClass+" space-y-4"}>
          <label htmlFor="don-product" className="block font-bold">Producto propio aprobado</label>
          <select id="don-product" value={form.productId} required className={inputClass}
            onChange={e=>setForm(v=>({...v,productId:e.target.value}))}>
            <option value="">Selecciona un producto</option>
            {available.map(p=><option key={p.id} value={p.id}>{p.name} ({p.quantity} {p.unit})</option>)}
          </select>
          <label htmlFor="don-foundation" className="block font-bold">Fundación</label>
          <select id="don-foundation" value={form.foundationId} required className={inputClass}
            onChange={e=>setForm(v=>({...v,foundationId:e.target.value}))}>
            <option value="">Selecciona una fundación</option>
            {foundations.map(f=><option key={f.id} value={f.id}>{f.name} · {f.city}</option>)}
          </select>
          <label htmlFor="don-quantity" className="block font-bold">Cantidad</label>
          <input id="don-quantity" type="number" min={1} max={100000} step={1} className={inputClass} required
            value={form.quantity} onChange={e=>setForm(v=>({...v,quantity:e.target.value}))}/>
          <button className={buttonClass} disabled={busy||available.length===0||foundations.length===0}>
            {busy?"Procesando...":"Ofrecer donación"}
          </button>
          <p className="text-xs text-[#68786D]">No se generan pagos ni envíos automáticos. La entrega se coordina entre las partes.</p>
        </form>
      </section>
      <section><h2 className="mb-4 text-2xl font-black">Historial y entregas</h2>
        <div className="space-y-4">{donations.map(d=><article className={cardClass} key={d.id}>
          <h3 className="font-bold">{d.product.name}</h3>
          <p className="mt-2 text-sm">{d.quantity} {d.product.unit} · {d.foundation.name}</p>
          <p className="mt-2 text-sm font-bold">Estado: {d.status}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {d.status==="OFFERED"&&myFoundation?.id===d.foundation.id&&
              <button disabled={busy} className={buttonClass} onClick={()=>void change(d.id,"accept")}>Aceptar oferta</button>}
            {d.status==="ACCEPTED"&&d.product.business?.ownerId===userId&&
              <button disabled={busy} className={buttonClass} onClick={()=>void change(d.id,"collect")}>Confirmar entrega</button>}
            {(d.status==="OFFERED"||d.status==="ACCEPTED")&&(myFoundation?.id===d.foundation.id||d.product.business?.ownerId===userId)&&
              <button disabled={busy} className="rounded-full border border-red-300 px-5 py-3 text-sm font-bold text-red-700"
                onClick={()=>void change(d.id,"cancel")}>Cancelar oferta</button>}
          </div>
        </article>)}
        {donations.length===0&&<p className={cardClass}>No hay donaciones asociadas a esta cuenta.</p>}
        </div>
      </section>
    </div>
  </PlatformShell>;
}
