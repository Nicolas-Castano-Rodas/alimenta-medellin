"use client";
import { useEffect, useState, type FormEvent } from "react";
import { platform, type Foundation } from "@/lib/platform-api";
import { PlatformShell, cardClass, buttonClass, inputClass } from "@/components/platform/shell";

export default function FoundationsPage() {
  const [list,setList]=useState<Foundation[]>([]);
  const [mine,setMine]=useState<Foundation | null>(null);
  const [form,setForm]=useState({name:"",city:"Medellín",contactEmail:""});
  const [error,setError]=useState("");
  const [success,setSuccess]=useState("");
  const [busy,setBusy]=useState(false);
  const [reload,setReload]=useState(0);
  useEffect(()=>{
    let mounted=true;
    async function load(){
      const publicList=await platform<Foundation[]>("foundations").catch(()=>[]);
      const own=await platform<Foundation | null>("foundations/mine").catch(()=>null);
      if(mounted){setList(publicList);setMine(own);}
    }
    void load();return()=>{mounted=false};
  },[reload]);
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setError("");setSuccess("");setBusy(true);
    try{
      await platform<Foundation>("foundations","POST",form);
      setSuccess("Fundación registrada. Un administrador deberá verificarla.");
      setReload(n=>n+1);
    }catch(e){setError(e instanceof Error?e.message:"Error al registrar.");}
    finally{setBusy(false);}
  }
  return <PlatformShell title="Fundaciones" description="Organizaciones verificadas que pueden recibir alimentos de establecimientos participantes. El registro de una fundación no supone su aprobación automática.">
    <div className="grid gap-8 lg:grid-cols-2">
      <section><h2 className="mb-4 text-2xl font-black">Organizaciones verificadas</h2>
        {list.length===0 && <p className={cardClass}>No hay organizaciones verificadas actualmente.</p>}
        <div className="space-y-4">{list.map(f=><article key={f.id} className={cardClass}>
          <h3 className="text-xl font-bold">{f.name}</h3>
          <p className="mt-2 text-sm">{f.city}</p>
          <p className="mt-2 break-all text-sm text-[#68786D]">{f.contactEmail}</p>
        </article>)}</div>
      </section>
      <section><h2 className="mb-4 text-2xl font-black">Registrar organización</h2>
        {mine ? <article className={cardClass}><h3 className="text-xl font-bold">{mine.name}</h3>
          <p className="mt-3">{mine.verified?"Verificada":"Pendiente de verificación"}</p>
          <p className="mt-3 text-sm text-[#68786D]">No es posible solicitar otra fundación desde esta cuenta.</p>
        </article> :
        <form onSubmit={e=>void submit(e)} className={cardClass+" space-y-4"}>
          <label className="block text-sm font-bold" htmlFor="foundation-name">Nombre de la organización</label>
          <input id="foundation-name" className={inputClass} required minLength={3} maxLength={150}
            value={form.name} onChange={e=>setForm(v=>({...v,name:e.target.value}))}/>
          <label className="block text-sm font-bold" htmlFor="foundation-city">Ciudad</label>
          <input id="foundation-city" className={inputClass} required minLength={2} maxLength={100}
            value={form.city} onChange={e=>setForm(v=>({...v,city:e.target.value}))}/>
          <label className="block text-sm font-bold" htmlFor="foundation-email">Correo de contacto público</label>
          <input id="foundation-email" type="email" className={inputClass} required maxLength={250}
            value={form.contactEmail} onChange={e=>setForm(v=>({...v,contactEmail:e.target.value}))}/>
          <p className="text-xs text-[#68786D]">El correo indicado será visible públicamente al verificarse la organización.</p>
          <button className={buttonClass} disabled={busy}>Solicitar verificación</button>
          {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
          {success&&<p role="status" className="text-sm text-green-800">{success}</p>}
        </form>}
      </section>
    </div>
  </PlatformShell>;
}
