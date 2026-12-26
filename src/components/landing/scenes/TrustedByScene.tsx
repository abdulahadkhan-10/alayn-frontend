"use client";

import React from "react";
import Image from "next/image";
import { FieldScene } from "../motion/GlobalField";
import { Assemble } from "../motion/primitives";

type Client = { name: string; logo: string; subtitle: string; tight?: boolean };

// The first FEATURED are always shown; the rest open from the "See all" button. Put the best known first.
const FEATURED = 8;

// tight: the artwork fills its file edge to edge, so it needs a little room to look as big as the others
const CLIENTS: Client[] = [
  { name: "Al Baik", logo: "/albaik.webp", subtitle: "QSR Chain" },
  { name: "Mezbaan", logo: "/mezbaan.webp", subtitle: "Fine Dining" },
  { name: "Al Mutam", logo: "/almutam.webp", subtitle: "Authentic Chinese" },
  { name: "The Meatt Boys", logo: "/meatboys.jpeg", subtitle: "Burgers & Grills" },
  { name: "MúrAbba", logo: "/murabba.jpeg", subtitle: "Luxury Café" },
  { name: "Abb's Corner", logo: "/abbcorner.png", subtitle: "Burgers & Fries", tight: true },
  { name: "Gully Bites", logo: "/gullybites.webp", subtitle: "Smash Burgers & Wraps" },
  { name: "Bowl Bite's", logo: "/bowlbites.png", subtitle: "Desserts & Shakes", tight: true },
  { name: "Origami Café", logo: "/origami.webp", subtitle: "Japanese Dining" },
];

function ClientCards({ clients }: { clients: Client[] }) {
  return (
    <ul className="flex flex-wrap justify-center gap-3 sm:gap-5">
      {clients.map((client) => (
        <li
          key={client.name}
          className="flex w-[calc(50%-6px)] flex-col items-center rounded-2xl border border-slate-200/70 bg-white px-3 py-5 text-center sm:w-[calc(50%-10px)] sm:px-5 sm:py-6 md:w-[calc(25%-15px)]"
        >
          <div className="relative h-24 w-full max-w-40 sm:h-28">
            <Image
              src={client.logo}
              alt={`${client.name} logo`}
              fill
              sizes="160px"
              className={`object-contain ${client.tight ? "p-1.5" : ""}`}
            />
          </div>
          <h3 className="mt-4 text-sm font-bold text-[var(--espresso)] sm:text-base">{client.name}</h3>
          <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">{client.subtitle}</p>
        </li>
      ))}
    </ul>
  );
}

export default function TrustedByScene() {
  return (
    <FieldScene
      id="trusted-by"
      domId="scene-trusted-by"
      chaos={0}
      sync={0}
      presence={1}
      className="py-16 sm:py-24 border-b border-slate-200/50"
      style={{
        background: "linear-gradient(180deg, #FAFAFA 0%, #FFFFFF 100%)",
        display: "flex",
        alignItems: "center",
        position: "relative",
        overflow: "hidden",
      }}
      ariaLabel="Trusted by Leading Brands"
    >
      {/* Subtle background flare */}
      <div 
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] bg-amber-500/5 blur-[120px] rounded-[100%] pointer-events-none"
        aria-hidden="true"
      />

      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <Assemble
          as="div"
          delay={0.1}
          style={{
            textAlign: "center",
            marginBottom: "48px",
          }}
        >
          <h2
            style={{
              fontFamily: "var(--font-playfair), Georgia, serif",
              fontSize: "clamp(1.75rem, 4vw, 2.5rem)",
              lineHeight: 1.1,
              fontWeight: 800,
              color: "var(--espresso)",
              letterSpacing: "-0.02em",
            }}
          >
            {CLIENTS.length >= 50 ? `${Math.floor(CLIENTS.length / 10) * 10}+ restaurants` : "Restaurants"} already running{" "}
            <br />
            <em style={{ fontStyle: "italic", color: "var(--amber)", fontWeight: 400 }}>
              on Alayn.
            </em>
          </h2>
        </Assemble>

        <Assemble delay={0.2} as="div" className="mx-auto w-full max-w-5xl">
          <ClientCards clients={CLIENTS.slice(0, FEATURED)} />
        </Assemble>

        {CLIENTS.length > FEATURED && (
          <details className="group mx-auto mt-8 w-full max-w-5xl">
            <summary className="mx-auto flex min-h-11 w-fit cursor-pointer list-none items-center rounded-full border border-slate-300 bg-white px-6 text-sm font-semibold text-[var(--espresso)] transition-colors hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--amber)] [&::-webkit-details-marker]:hidden">
              <span className="group-open:hidden">See all {CLIENTS.length} restaurants</span>
              <span className="hidden group-open:inline">Show fewer</span>
            </summary>
            <div className="mt-8">
              <ClientCards clients={CLIENTS.slice(FEATURED)} />
            </div>
          </details>
        )}
      </div>
    </FieldScene>
  );
}
