"use client";

import { ImagePlus, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/primitives";

const MAX_MB = 5;
const MAX_PHOTOS = 6;

/** Uploads straight from the browser to photo storage; the server only signs the upload. */
async function upload(file: File): Promise<string> {
  const { data } = await api.post<Record<string, string | number>>("rental-photos/sign");
  const form = new FormData();
  for (const [from, to] of [["timestamp", "timestamp"], ["folder", "folder"], ["type", "type"], ["uploadPreset", "upload_preset"], ["signature", "signature"], ["apiKey", "api_key"]]) {
    if (data[from] != null) form.append(to, String(data[from]));
  }
  form.append("file", file);
  const res = await fetch(String(data.uploadUrl), { method: "POST", body: form });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.secure_url) throw new Error("The photo could not be uploaded. Please try again.");
  return body.secure_url;
}

export function PhotosField({ value, onChange, onBusy }: { value: string[]; onChange: (urls: string[]) => void; onBusy: (busy: boolean) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const work = (b: boolean) => {
    setBusy(b);
    onBusy(b);
  };
  const choose = async (files: File[]) => {
    if (!files.length) return;
    const room = MAX_PHOTOS - value.length;
    if (files.length > room) toast.warning(`Only ${MAX_PHOTOS} photos fit, so some were left out.`);
    const urls = [...value];
    work(true);
    try {
      for (const file of files.slice(0, room)) {
        if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error(`${file.name}: choose a JPG, PNG or WebP photo.`);
        if (file.size > MAX_MB * 1024 * 1024) throw new Error(`${file.name} is too big. Choose one under ${MAX_MB} MB.`);
        urls.push(await upload(file));
        onChange([...urls]);
      }
    } catch (e) {
      toast.error("Photo not added", { description: (e as Error).message });
    } finally {
      work(false);
    }
  };
  return (
    <div>
      <p className="text-[13px] font-medium">Photos</p>
      <p className="mb-2 text-xs text-muted">Up to {MAX_PHOTOS}. The first one is shown in the list.</p>
      <div className="flex flex-wrap items-center gap-3">
        {value.map((url, i) => (
          <span key={url} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={`Photo ${i + 1}`} className="size-20 rounded-md border border-border object-cover" />
            <button
              type="button"
              disabled={busy}
              aria-label={`Remove photo ${i + 1}`}
              onClick={() => onChange(value.filter((u) => u !== url))}
              className="absolute -right-2 -top-2 grid size-6 place-items-center rounded-full border border-border bg-surface text-muted hover:text-danger disabled:opacity-50"
            >
              <X className="size-3.5" />
            </button>
          </span>
        ))}
        {value.length < MAX_PHOTOS && (
          <Button type="button" size="sm" loading={busy} icon={<ImagePlus className="size-4" />} onClick={() => input.current?.click()}>Add photos</Button>
        )}
        <input
          ref={input}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          aria-label="Photos"
          onChange={(e) => {
            void choose([...(e.target.files ?? [])]);
            e.target.value = "";
          }}
        />
      </div>
    </div>
  );
}
