"use client";

import React, { useState } from "react";
import Image from "next/image";
import { Pause, Play } from "lucide-react";
import { FieldScene } from "../motion/GlobalField";
import { Assemble } from "../motion/primitives";

type Client = {
  name: string;
  logo: string;
  subtitle: string;
  /** The logo is already a circle, so it fills the plate */
  round?: boolean;
  /** Plate colour, for a logo whose file has a coloured background */
  plate?: string;
};

// Add a restaurant here and it joins the belt; nothing else needs to change.
const CLIENTS: Client[] = [
  { name: "Al Baik", logo: "/albaik.webp", subtitle: "QSR Chain" },
  { name: "Mezbaan", logo: "/mezbaan.webp", subtitle: "Fine Dining" },
  { name: "Al Mutam", logo: "/almutam.webp", subtitle: "Authentic Chinese", plate: "#000000" },
  { name: "The Meatt Boys", logo: "/meatboys.jpeg", subtitle: "Burgers & Grills", round: true },
  { name: "MúrAbba", logo: "/murabba.jpeg", subtitle: "Luxury Café", round: true },
  { name: "Abb's Corner", logo: "/abbcorner.png", subtitle: "Burgers & Fries", round: true },
  { name: "Gully Bites", logo: "/gullybites.webp", subtitle: "Smash Burgers & Wraps", round: true },
  { name: "Bowl Bite's", logo: "/bowlbites.png", subtitle: "Desserts & Shakes" },
  { name: "Origami Café", logo: "/origami.webp", subtitle: "Japanese Dining" },
];

const ROWS = CLIENTS.length > 40 ? 3 : CLIENTS.length > 14 ? 2 : 1;
const SECONDS_PER_PLATE = 5;
// Half the track must be wider than the screen or the loop shows a gap: 16 plates cover 3,500px
const MIN_PLATES = 16;

function Belt({ clients, reverse, paused }: { clients: Client[]; reverse: boolean; paused: boolean }) {
  const perHalf = clients.length * Math.ceil(MIN_PLATES / clients.length);
  const plates = Array.from({ length: perHalf * 2 }, (_, i) => clients[i % clients.length]);
  return (
    // Reduced motion: the belt stands still, repeats are hidden and it scrolls by hand
    <div className="group overflow-hidden motion-reduce:overflow-x-auto">
      <ul
        className="flex w-max animate-[plate-belt_linear_infinite] group-hover:[animation-play-state:paused] motion-reduce:animate-none"
        style={{
          animationDuration: `${perHalf * SECONDS_PER_PLATE}s`,
          animationDirection: reverse ? "reverse" : "normal",
          animationPlayState: paused ? "paused" : undefined,
        }}
      >
        {plates.map((client, i) => {
          const repeat = i >= clients.length;
          return (
            <li
              key={i}
              aria-hidden={repeat}
              className={`w-40 shrink-0 text-center sm:w-56 ${repeat ? "motion-reduce:hidden" : ""}`}
            >
              <div
                className="relative mx-auto h-32 w-32 overflow-hidden rounded-full border border-[var(--border-warm)] shadow-[0_14px_28px_-14px_rgba(27,42,74,0.35)] sm:h-44 sm:w-44"
                style={{ background: client.plate ?? "#FFFFFF" }}
              >
                <div className={`absolute ${client.round ? "inset-1.5" : client.plate ? "inset-[8%]" : "inset-[14%]"}`}>
                  <Image
                    src={client.logo}
                    alt={repeat ? "" : `${client.name} logo`}
                    fill
                    sizes="176px"
                    // Lazy loading only starts once a plate slides into view, so it would arrive blank
                    loading="eager"
                    fetchPriority="low"
                    className="object-contain"
                  />
                </div>
              </div>
              <h3 className="mt-5 text-sm font-bold text-[var(--espresso)] sm:text-base">{client.name}</h3>
              <p className="mt-0.5 px-2 text-xs text-[var(--muted)] sm:text-sm">{client.subtitle}</p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function TrustedByScene() {
  const [paused, setPaused] = useState(false);
  return (
    <FieldScene
      id="trusted-by"
      domId="scene-trusted-by"
      chaos={0}
      sync={0}
      presence={1}
      className="py-16 sm:py-24 border-b border-slate-200/50"
      style={{
        background: "#FFFFFF",
        position: "relative",
        overflow: "hidden",
      }}
      ariaLabel="Trusted by Leading Brands"
    >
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
      </div>

      <Assemble delay={0.2} as="div" className="space-y-10">
        {Array.from({ length: ROWS }, (_, row) => (
          <Belt key={row} clients={CLIENTS.filter((_, i) => i % ROWS === row)} reverse={row % 2 === 1} paused={paused} />
        ))}
      </Assemble>

      <button
        type="button"
        onClick={() => setPaused(!paused)}
        aria-label={paused ? "Play the moving logos" : "Pause the moving logos"}
        className="mx-auto mt-6 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-[var(--muted)] transition-colors hover:bg-[var(--cream-light)] hover:text-[var(--espresso)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--amber)] motion-reduce:hidden"
      >
        {paused ? <Play className="h-4 w-4" aria-hidden="true" /> : <Pause className="h-4 w-4" aria-hidden="true" />}
      </button>
    </FieldScene>
  );
}
