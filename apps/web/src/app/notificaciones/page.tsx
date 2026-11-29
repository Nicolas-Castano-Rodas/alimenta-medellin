"use client";
import { useEffect, useState } from "react";
import { platform } from "@/lib/platform-api";
import { PlatformShell, cardClass, buttonClass } from "@/components/platform/shell";
type Notice={id:string;title:string;body:string;read:boolean;createdAt:string};
export default function NotificationsPage(){
  const [items,setItems]=useState<Notice[]>([]);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState("");
  const [reload,setReload]=useState(0);
  useEffect(()=>{
    let active=true;
    async function load(){
      try{const r=await platform<Notice[]>("notifications/mine");if(active){setItems(r);setError("");}}
      catch(e){if(active)setError(e instanceof Error?e.message:"Error al cargar.");}
    }
    void load();return()=>{active=false};
  },[reload]);
  async function markRead(id:string){
    setBusy(id);
    try{await platform("notifications/"+id+"/read","PATCH",{});
      setReload(n=>n+1);}
    catch(e){setError(e instanceof Error?e.message:"Error al actualizar.");}
    finally{setBusy("");}
  }
  return <PlatformShell title="Notificaciones" description="Avisos de reservas, donaciones y decisiones administrativas, visibles únicamente desde tu cuenta.">
    {error&&<p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-red-700">{error}</p>}
    {items.length===0&&<p className={cardClass}>No hay avisos para mostrar.</p>}
    <div className="grid gap-4 md:grid-cols-2">{items.map(n=><article key={n.id} className={cardClass}>
      <p className="text-xs text-[#68786D]">{n.read?"Leído":"● Sin leer"} · {new Date(n.createdAt).toLocaleDateString("es-CO")}</p>
      <h2 className="mt-3 text-xl font-black">{n.title}</h2>
      <p className="mt-3 whitespace-pre-wrap text-sm leading-6">{n.body}</p>
      {!n.read&&<button className={"mt-5 "+buttonClass} disabled={busy===n.id} onClick={()=>void markRead(n.id)}>Marcar leído</button>}
    </article>)}</div>
  </PlatformShell>;
}
