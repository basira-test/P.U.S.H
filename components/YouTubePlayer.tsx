"use client";

import Image from "next/image";
import { useState } from "react";
import { youtubeThumb } from "@/lib/youtube";

// مشغّل يوتيوب خفيف (Facade): يعرض الصورة المصغّرة فقط ولا يحمّل مشغّل YouTube الثقيل إلا عند ضغط الطالب على التشغيل
export default function YouTubePlayer({ youtubeId, title }: { youtubeId: string; title: string }) {
  const [playing, setPlaying] = useState(false);

  return (
    <div className="aspect-video-box relative overflow-hidden rounded-2xl border border-olive/15 bg-black shadow-card">
      {playing ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0`}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          loading="lazy"
          className="h-full w-full border-0"
        />
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          aria-label={`تشغيل الفيديو: ${title}`}
          className="group relative flex h-full w-full items-center justify-center bg-black text-right"
        >
          <Image
            src={youtubeThumb(youtubeId)}
            alt={title}
            fill
            unoptimized
            loading="lazy"
            sizes="(max-width: 1024px) 100vw, 900px"
            className="object-cover opacity-85 transition duration-300 group-hover:scale-[1.02] group-hover:opacity-100"
          />
          <span className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/15 to-transparent" />
          <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-parchment text-clay shadow-xl transition group-hover:scale-110">
            <svg viewBox="0 0 24 24" className="h-7 w-7 translate-x-0.5" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
          <span className="absolute bottom-4 right-4 rounded-full bg-black/65 px-3.5 py-1.5 text-xs font-bold text-white backdrop-blur-sm">
            اضغط لتشغيل الفيديو
          </span>
        </button>
      )}
    </div>
  );
}
