"use client";
import { useState } from "react";
import { platform } from "@/lib/platform-api";
import { PlatformShell, cardClass, buttonClass } from "@/components/platform/shell";
type Nearby={id:string;name:string;address:string;city:string;latitude:number;longitude:number;distanceKm:number};
export default function NearbyPage(){
  const [results,setResults]=useState<Nearby[]>([]);
  const [coords,setCoords]=useState<{lat:number;lng:number}|null>(null);
  const [radius,setRadius]=useState(10);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function search(lat:number,lng:number,km:number){
    setBusy(true);setError("");
    try{
      const r=await platform<Nearby[]>(
        "locations/nearby?lat="+lat+"&lng="+lng+"&radiusKm="+km);
      setResults(r);setCoords({lat,lng});
    }catch(e){setError(e instanceof Error?e.message:"No se encontraron establecimientos.");}
    finally{setBusy(false);}
  }
  function useLocation(){
    if(!("geolocation" in navigator)){
      setError("Este navegador no permite consultar ubicación.");return;
    }
    navigator.geolocation.getCurrentPosition(
      p=>{void search(p.coords.latitude,p.coords.longitude,radius)},
      ()=>setError("No se pudo obtener la ubicación. Debes permitir el acceso desde un contexto seguro HTTPS."),
      {enableHighAccuracy:false,timeout:10000,maximumAge:60000},
    );
  }
  return <PlatformShell title="Establecimientos cerca de mí" description="La ubicación solo se solicita cuando pulsas el botón. Mostramos establecimientos que eligieron compartir públicamente su ubicación.">
    <div className={cardClass+" flex flex-wrap items-center gap-4"}>
      <label htmlFor="radius" className="font-semibold">Distancia máxima</label>
      <select id="radius" className="rounded-xl border border-[#DCEBDD] p-3" value={radius}
        onChange={e=>setRadius(Number(e.target.value))}>
        {[1,3,5,10,20,30].map(r=><option value={r} key={r}>{r} km</option>)}
      </select>
      <button className={buttonClass} disabled={busy} onClick={useLocation}>
        {busy?"Buscando...":"Usar mi ubicación"}
      </button>
      {coords&&<button className="rounded-full border border-[#DCEBDD] px-5 py-3" onClick={()=>void search(coords.lat,coords.lng,radius)}>Actualizar</button>}
    </div>
    {error&&<p role="alert" className="mt-5 text-red-700">{error}</p>}
    {coords&&<div className="mt-6 rounded-2xl border border-[#DCEBDD] bg-white p-3">
      <iframe title="Mapa aproximado de búsqueda" className="h-72 w-full rounded-xl" loading="lazy"
        referrerPolicy="no-referrer"
        src={"https://www.openstreetmap.org/export/embed.html?bbox="+
          [coords.lng-.03,coords.lat-.02,coords.lng+.03,coords.lat+.02].join("%2C")+
          "&layer=mapnik&marker="+coords.lat+"%2C"+coords.lng}/>
      <p className="mt-2 text-xs text-[#68786D]">El mapa de OpenStreetMap es un servicio externo. Los resultados de ALIMENTA se presentan debajo.</p>
    </div>}
    <div className="mt-8 grid gap-4 md:grid-cols-2">{results.map(item=><article key={item.id} className={cardClass}>
      <h2 className="text-xl font-bold">{item.name}</h2>
      <p className="mt-2 text-sm">{item.address} · {item.city}</p>
      <p className="mt-2 text-sm font-semibold">{item.distanceKm.toFixed(1)} km aproximadamente</p>
      <a className="mt-4 inline-block text-sm font-bold underline" target="_blank" rel="noopener noreferrer"
        href={"https://www.openstreetmap.org/?mlat="+item.latitude+"&mlon="+item.longitude+"#map=16/"+item.latitude+"/"+item.longitude}>Ver ubicación en el mapa</a>
    </article>)}</div>
    {coords&&results.length===0&&!busy&&<p className="mt-5 text-sm text-[#68786D]">No hay ubicaciones públicas dentro del radio seleccionado.</p>}
  </PlatformShell>;
}
