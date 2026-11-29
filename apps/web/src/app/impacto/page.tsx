"use client";
import { useEffect,useState } from "react";
import { platform } from "@/lib/platform-api";
import { PlatformShell, cardClass } from "@/components/platform/shell";
type Impact={verifiedBusinesses:number;publishedProducts:number;verifiedFoundations:number;completedReservations:number;completedDonations:number;note:string};
type Business={products:number;publishedProducts:number;reservations:number;collectedReservations:number;collectedUnits:number;collectedValueCOP:string;donations:number;deliveredDonations:number;donatedUnits:number};
export default function ImpactPage(){
  const [impact,setImpact]=useState<Impact|null>(null);
  const [business,setBusiness]=useState<Business|null>(null);
  const [error,setError]=useState("");
  useEffect(()=>{
    let active=true;
    async function load(){
      try{const r=await platform<Impact>("analytics/impact");if(active)setImpact(r);}
      catch(e){if(active)setError(e instanceof Error?e.message:"Error al consultar impacto.");}
      try{const r=await platform<Business>("analytics/business");if(active)setBusiness(r);}
      catch{/* Estadísticas privadas disponibles únicamente tras iniciar sesión. */}
    }
    void load();return()=>{active=false};
  },[]);
  return <PlatformShell title="Impacto de ALIMENTA" description="Indicadores verificados directamente en la base de datos. No se atribuyen ahorros ambientales sin metodología y evidencia.">
    {error&&<p role="alert" className="mb-5 text-red-700">{error}</p>}
    <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {impact&&[
        ["Establecimientos aprobados",impact.verifiedBusinesses],
        ["Productos publicados",impact.publishedProducts],
        ["Fundaciones verificadas",impact.verifiedFoundations],
        ["Reservas recogidas",impact.completedReservations],
        ["Donaciones entregadas",impact.completedDonations],
      ].map(([label,value])=><article className={cardClass} key={label}>
        <p className="text-sm text-[#68786D]">{label}</p>
        <p className="mt-3 text-4xl font-black">{value}</p>
      </article>)}
    </section>
    <p className="mt-6 text-sm text-[#68786D]">{impact?.note}</p>
    {business&&<section className="mt-12">
      <h2 className="mb-5 text-2xl font-black">Indicadores de mis establecimientos</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[
        ["Productos registrados",business.products],["Publicados",business.publishedProducts],
        ["Reservas",business.reservations],["Recogidas",business.collectedReservations],
        ["Unidades recogidas",business.collectedUnits],["Donaciones",business.donations],
        ["Donaciones entregadas",business.deliveredDonations],["Unidades donadas",business.donatedUnits],
        ["Valor de reservas recogidas (COP)",business.collectedValueCOP],
      ].map(([label,value])=><article className={cardClass} key={label}>
        <p className="text-sm text-[#68786D]">{label}</p><p className="mt-3 text-2xl font-black">{value}</p>
      </article>)}</div>
    </section>}
  </PlatformShell>;
}
