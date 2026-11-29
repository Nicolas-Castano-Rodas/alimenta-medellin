"use client";
import { useEffect,useState,type FormEvent } from "react";
import { platform } from "@/lib/platform-api";
import { PlatformShell, cardClass, buttonClass, inputClass } from "@/components/platform/shell";
type Business={id:string;name:string;verified:boolean};
export default function BusinessLocationPage(){
  const [businesses,setBusinesses]=useState<Business[]>([]);
  const [businessId,setBusinessId]=useState("");
  const [lat,setLat]=useState("");
  const [lng,setLng]=useState("");
  const [publicLoc,setPublicLoc]=useState(false);
  const [error,setError]=useState("");
  const [success,setSuccess]=useState("");
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    let active=true;
    async function load(){
      try{
        const response=await fetch("/api/panel/businesses",{cache:"no-store"});
        if(!response.ok)throw new Error("Inicia sesión para gestionar ubicaciones.");
        const r=await response.json() as Business[];
        if(active)setBusinesses(r.filter(b=>b.verified));
      }catch(e){if(active)setError(e instanceof Error?e.message:"Error.");}
    }
    void load();return()=>{active=false};
  },[]);
  function getLocation(){
    if(!("geolocation" in navigator)){setError("Ubicación no disponible.");return;}
    navigator.geolocation.getCurrentPosition(
      p=>{setLat(String(p.coords.latitude));setLng(String(p.coords.longitude));},
      ()=>setError("No se obtuvo el permiso de ubicación."),
      {enableHighAccuracy:true,timeout:15000},
    );
  }
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setError("");setSuccess("");setBusy(true);
    try{
      if(!businesses.some(b=>b.id===businessId))throw new Error("Selecciona tu establecimiento verificado.");
      const latitude=Number(lat),longitude=Number(lng);
      if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||latitude< -90||latitude>90||longitude< -180||longitude>180)
        throw new Error("Coordenadas inválidas.");
      await platform("locations/businesses/"+businessId,"PATCH",{
        latitude,longitude,locationPublic:publicLoc,
      });
      setSuccess(publicLoc?"Ubicación compartida públicamente.":"Ubicación privada guardada.");
    }catch(e){setError(e instanceof Error?e.message:"Error al guardar.");}
    finally{setBusy(false);}
  }
  return <PlatformShell title="Ubicación de mi establecimiento" description="La ubicación exacta se hace pública únicamente con tu autorización explícita. Utiliza la ubicación del negocio, no la de tu domicilio personal.">
    <form onSubmit={e=>void submit(e)} className={cardClass+" max-w-2xl space-y-5"}>
      <label htmlFor="loc-business" className="block font-bold">Establecimiento verificado</label>
      <select id="loc-business" required className={inputClass} value={businessId} onChange={e=>setBusinessId(e.target.value)}>
        <option value="">Selecciona un establecimiento</option>
        {businesses.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}
      </select>
      <button type="button" onClick={getLocation} className="rounded-full border border-[#DCEBDD] px-5 py-3 text-sm font-bold">Usar mi ubicación actual</button>
      <label htmlFor="latitude" className="block font-bold">Latitud</label>
      <input id="latitude" required className={inputClass} value={lat} onChange={e=>setLat(e.target.value)}/>
      <label htmlFor="longitude" className="block font-bold">Longitud</label>
      <input id="longitude" required className={inputClass} value={lng} onChange={e=>setLng(e.target.value)}/>
      <label className="flex items-start gap-3 text-sm font-semibold">
        <input type="checkbox" checked={publicLoc} onChange={e=>setPublicLoc(e.target.checked)} className="mt-1"/>
        Autorizo mostrar la ubicación del establecimiento en el mapa público.
      </label>
      <button className={buttonClass} disabled={busy}>{busy?"Guardando...":"Guardar ubicación"}</button>
      {error&&<p role="alert" className="text-red-700">{error}</p>}
      {success&&<p role="status" className="text-green-700">{success}</p>}
    </form>
  </PlatformShell>;
}
