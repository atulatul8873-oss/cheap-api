"use client";

import { useState } from "react";
import { LandingCobalt } from "@/components/layouts/cobalt";
import { LandingBlueprint } from "@/components/layouts/blueprint";
import { LandingDusk } from "@/components/layouts/dusk";
import { LandingNewsprint } from "@/components/layouts/newsprint";
import { LandingLumen } from "@/components/layouts/lumen";
import { loadCatalog } from "@/lib/catalog";
import { getSettings } from "@/lib/settings";
import { appOrigin } from "@/lib/guard";
import { Globe, Code, Palette, Sun, Moon, Grid, Layers } from "lucide-react";

type LayoutType = "cobalt" | "blueprint" | "dusk" | "newsprint" | "lumen";

const layouts: { id: LayoutType; name: string; icon: React.ElementType; description: string }[] = [
  { id: "cobalt", name: "Cobalt", icon: Code, description: "Developer-first with ASCII grid, electric cobalt accents" },
  { id: "blueprint", name: "Blueprint", icon: Layers, description: "Technical architecture style, prussian blue sheet" },
  { id: "dusk", name: "Dusk", icon: Moon, description: "Enterprise finance style, smoked glass product shots" },
  { id: "newsprint", name: "Newsprint", icon: Globe, description: "Editorial broadsheet style, serif type, traditional look" },
  { id: "lumen", name: "Lumen", icon: Palette, description: "AI-focused with glowing gradients and edge network" },
];

export default async function HomePage() {
  const [models, settings, origin] = await Promise.all([loadCatalog(), getSettings(), appOrigin()]);
  const appUrl = (process.env.APP_URL || origin).replace(/\/$/, "");
  const [layout, setLayout] = useState<LayoutType>("cobalt");
  
  const LayoutComponent = {
    cobalt: LandingCobalt,
    blueprint: LandingBlueprint,
    dusk: LandingDusk,
    newsprint: LandingNewsprint,
    lumen: LandingLumen,
  }[layout];

  return (
    <>
      <style>{`
        @import "tailwindcss";
        
        html { color-scheme: light; }
        
        .font-serif {
          font-family: "Georgia", "Times New Roman", serif;
        }
        
        .font-mono {
          font-family: "Fira Code", "Courier New", monospace;
        }
      `}</style>
      
      <div className="min-h-screen bg-[#f8f9fa]">
        {/* Layout Selector Header */}
        <div className="sticky top-0 z-50 bg-[#f8f9fa] border-b border-[#e9ecef] shadow-sm">
          <div className="mx-auto max-w-7xl px-6 py-4">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <h1 className="text-xl font-bold text-[#1a1a1a]">Apiproton</h1>
                <p className="text-sm text-[#6c757d]">Select your preferred layout theme</p>
              </div>
              
              <div className="flex flex-wrap gap-2">
                {layouts.map((l) => {
                  const Icon = l.icon;
                  return (
                    <button
                      key={l.id}
                      onClick={() => setLayout(l.id)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                        layout === l.id
                          ? "bg-[#0ea5e9] text-white shadow-md"
                          : "bg-white border border-[#e9ecef] text-[#1a1a1a] hover:bg-[#f1f5f9]"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {l.name}
                    </button>
                  );
                })}
              </div>
            </div>
            
            {/* Layout Description */}
            <div className="mt-4 text-sm text-[#6c757d]">
              <span className="font-semibold text-[#0ea5e9]">
                {layouts.find((l) => l.id === layout)?.name}
              </span>
              {` - `}
              {layouts.find((l) => l.id === layout)?.description}
            </div>
          </div>
        </div>
        
        {/* Main Content */}
        <LayoutComponent models={models} appUrl={appUrl} minTopupUsd={settings.minTopupUsd} />
      </div>
    </>
  );
}
