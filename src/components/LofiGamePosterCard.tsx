"use client";

import React from "react";
import {
  ExternalLink,
  Gamepad2,
  Laptop,
  Play,
  Smartphone,
} from "lucide-react";
import type { AppLanguage } from "@/lib/i18n";

const GAME_URL = "https://lofiescape.fun/";
const POSTER_SRC = "/games/lofi_ice_escape_poster.jpg";

interface GameCopy {
  eyebrow: string;
  deviceBadge: string;
  description: string;
  playCta: string;
  compactSub: string;
}

const GAME_COPY: Record<AppLanguage, GameCopy> = {
  en: {
    eyebrow: "SUI ECOSYSTEM 3D GAME",
    deviceBadge: "MOBILE & PC",
    description:
      "Carve down snowy alpine peaks with Lofi & your Lil Yetis while outrunning the avalanche to the Shelter. Play smoothly on Mobile & PC!",
    playCta: "PLAY LOFI ICE ESCAPE",
    compactSub: "3D Snowboarding · Mobile & PC",
  },
  id: {
    eyebrow: "GAME 3D EKOSISTEM SUI",
    deviceBadge: "HP & PC",
    description:
      "Meluncur menuruni puncak bersalju bersama Lofi & Lil Yetis menghindari longsoran salju menuju Shelter. Bisa dimainkan langsung di HP & PC!",
    playCta: "MAIN LOFI ICE ESCAPE",
    compactSub: "Game 3D Snowboarding · HP & PC",
  },
  zh: {
    eyebrow: "SUI 生态 3D 滑雪游戏",
    deviceBadge: "手机 & PC",
    description:
      "与 Lofi 和小雪人一起从雪山疾驰滑下，躲避雪崩冲向庇护所。支持手机和 PC 直接畅玩！",
    playCta: "立即游玩 LOFI ICE ESCAPE",
    compactSub: "3D 滑雪小游戏 · 手机 & PC",
  },
  vi: {
    eyebrow: "GAME 3D HỆ SINH THÁI SUI",
    deviceBadge: "MOBILE & PC",
    description:
      "Trượt tuyết 3D xuống đỉnh núi băng cùng Lofi & các Lil Yetis để thoát khỏi tuyết lở. Chơi mượt trên cả Mobile & PC!",
    playCta: "CHƠI LOFI ICE ESCAPE",
    compactSub: "Trượt tuyết 3D · Mobile & PC",
  },
  th: {
    eyebrow: "เกม 3D ระบบนิเวศ SUI",
    deviceBadge: "MOBILE & PC",
    description:
      "เล่นสโนว์บอร์ด 3D ลงยอดเขาหิมะกับ Lofi และ Lil Yetis หนีหิมะถล่มสู่ที่พัก เล่นได้ทั้งบนมือถือและ PC!",
    playCta: "เล่น LOFI ICE ESCAPE",
    compactSub: "เกมสโนว์บอร์ด 3D · Mobile & PC",
  },
  ru: {
    eyebrow: "3D-ИГРА В ЭКОСИСТЕМЕ SUI",
    deviceBadge: "MOBILE & PC",
    description:
      "Спускайся на сноуборде по заснеженным склонам с Lofi и Lil Yetis, уходя от лавины к убежищу. Работает на телефоне и ПК!",
    playCta: "ИГРАТЬ В LOFI ICE ESCAPE",
    compactSub: "3D-сноуборд · Mobile & PC",
  },
  es: {
    eyebrow: "JUEGO 3D ECOSISTEMA SUI",
    deviceBadge: "MÓVIL Y PC",
    description:
      "Deslízate por picos nevados en snowboard con Lofi y tus Lil Yetis escapando de la avalancha hacia el refugio. ¡Jugable en móvil y PC!",
    playCta: "JUGAR LOFI ICE ESCAPE",
    compactSub: "Snowboard 3D · Móvil y PC",
  },
};

interface LofiGamePosterCardProps {
  language?: AppLanguage;
  variant?: "banner" | "compact";
}

export function LofiGamePosterCard({
  language = "en",
  variant = "banner",
}: LofiGamePosterCardProps) {
  const copy = GAME_COPY[language] || GAME_COPY.en;

  if (variant === "compact") {
    return (
      <a
        href={GAME_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="group flex items-center gap-3 rounded-lg p-2 bg-gradient-to-r from-[#122444]/90 via-[#101e38]/92 to-[#1f1a2d]/90 border border-sky-400/35 hover:border-orange-400/75 transition-all shadow-[0_6px_18px_rgba(2,8,20,0.42)]"
      >
        <div className="relative w-12 h-12 rounded-md overflow-hidden shrink-0 border border-sky-300/40 bg-[#1b233a]">
          <img
            src={POSTER_SRC}
            alt="LOFI ICE ESCAPE"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <Gamepad2 className="w-3 h-3 text-orange-400 shrink-0" />
            <span className="font-display text-xs font-bold tracking-wider text-slate-50 truncate">
              LOFI ICE ESCAPE
            </span>
          </div>
          <div className="font-mono-tech text-[9px] text-sky-200/80 truncate mt-0.5">
            {copy.compactSub}
          </div>
        </div>
        <span className="shrink-0 p-1.5 rounded-md bg-orange-500/20 border border-orange-400/55 text-orange-200 group-hover:bg-orange-500/35 transition-colors">
          <ExternalLink className="w-3.5 h-3.5" />
        </span>
      </a>
    );
  }

  return (
    <section aria-label="LOFI ICE ESCAPE Mini-Game Showcase" className="pb-4">
      <a
        href={GAME_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="group block rounded-xl overflow-hidden border border-sky-300/35 hover:border-orange-400/75 bg-gradient-to-br from-[#13264a]/92 via-[#0f1d38]/92 to-[#21192c]/94 backdrop-blur-md shadow-[0_14px_36px_rgba(4,8,20,0.5),inset_0_1px_0_rgba(186,230,253,0.22)] transition-all duration-300"
      >
        <div className="grid grid-cols-1 sm:grid-cols-[190px_minmax(0,1fr)] md:grid-cols-[206px_minmax(0,1fr)] items-stretch">
          {/* User's Official Square 1:1 LOFI ICE ESCAPE Poster Artwork (100% uncropped!) */}
          <div className="relative aspect-square w-full max-w-[260px] mx-auto sm:max-w-none overflow-hidden bg-[#1b233a] shrink-0">
            <img
              src={POSTER_SRC}
              alt="LOFI ICE ESCAPE — 3D Alpine Snowboarding Game on Sui"
              className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
            />
          </div>

          {/* Poster Info + Play CTA */}
          <div className="p-3.5 sm:p-4 flex flex-col justify-between gap-2.5 min-w-0">
            <div>
              <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
                <span className="inline-flex items-center gap-1 font-mono-tech text-[9px] font-bold px-2 py-0.5 rounded-full bg-sky-500/18 border border-sky-300/45 text-sky-200">
                  <Gamepad2 className="w-3 h-3 text-orange-400" />
                  {copy.eyebrow}
                </span>
                <span className="inline-flex items-center gap-1 font-mono-tech text-[9px] font-bold px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/45 text-emerald-200 shrink-0">
                  <Smartphone className="w-2.5 h-2.5" />
                  <Laptop className="w-2.5 h-2.5" />
                  {copy.deviceBadge}
                </span>
              </div>
              <h2 className="font-display text-base sm:text-lg font-bold tracking-[0.08em] text-slate-50 uppercase group-hover:text-orange-200 transition-colors">
                LOFI ICE ESCAPE
              </h2>
              <p className="text-xs text-slate-300/90 mt-1 leading-relaxed">
                {copy.description}
              </p>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-sky-300/15 flex-wrap">
              <span className="font-mono-tech text-[10px] text-sky-300/90 truncate">
                lofiescape.fun
              </span>
              <span className="keycap-btn keycap-orange rounded-md px-3.5 py-1.5 font-display text-[11px] font-bold tracking-wider uppercase inline-flex items-center gap-1.5 shrink-0">
                <Play className="w-3 h-3 fill-current" />
                {copy.playCta}
                <ExternalLink className="w-3 h-3" />
              </span>
            </div>
          </div>
        </div>
      </a>
    </section>
  );
}
