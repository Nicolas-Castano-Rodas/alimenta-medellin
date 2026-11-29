import Link from "next/link";
import type { ReactNode } from "react";

const links = [
  ["/explorar", "Explorar"], ["/reservas", "Reservas"],
  ["/fundaciones", "Fundaciones"], ["/donaciones", "Donaciones"],
  ["/notificaciones", "Avisos"], ["/cerca-de-mi", "Cerca de mí"],
  ["/impacto", "Impacto"], ["/establecimiento", "Mi comercio"],
  ["/administracion", "Administración"],
];

export function PlatformShell({ title, description, children }: {
  title: string; description: string; children: ReactNode;
}) {
  return (
    <main className="min-h-screen bg-[#F7F6EF] text-[#123B2C]">
      <header className="border-b border-[#DCEBDD] bg-white">
        <nav className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-5">
          <Link href="/" className="text-xl font-black">🌿 ALIMENTA</Link>
          <Link href="/mi-cuenta" className="rounded-full bg-[#123B2C] px-5 py-2 text-sm font-bold text-white">Mi cuenta</Link>
        </nav>
        <div className="mx-auto flex max-w-7xl flex-wrap gap-2 px-5 pb-4">
          {links.map(([href,label]) => (
            <Link key={href} href={href}
              className="rounded-full border border-[#DCEBDD] px-3 py-2 text-xs font-semibold hover:bg-[#DCEBDD]">
              {label}
            </Link>
          ))}
        </div>
      </header>
      <section className="mx-auto max-w-7xl px-5 py-12">
        <h1 className="text-3xl font-black sm:text-5xl">{title}</h1>
        <p className="mb-9 mt-4 max-w-3xl leading-7 text-[#68786D]">{description}</p>
        {children}
      </section>
      <footer className="border-t border-[#DCEBDD] p-7 text-center text-xs text-[#68786D]">
        ALIMENTA · Medellín · La comida merece una segunda oportunidad
      </footer>
    </main>
  );
}

export const cardClass = "rounded-3xl border border-[#DCEBDD] bg-white p-6 shadow-sm";
export const buttonClass = "rounded-full bg-[#123B2C] px-5 py-3 text-sm font-bold text-white disabled:opacity-50";
export const inputClass = "w-full rounded-xl border border-[#D3DFD2] bg-[#F7F9F5] px-4 py-3";
