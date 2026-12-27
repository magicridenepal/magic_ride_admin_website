"use client";

import { ImagePlus } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/primitives";

const MAX_MB = 5;

/** Uploads straight from the browser to photo storage; the server only signs the upload. */
async function upload(file: File): Promise<string> {
  const { data } = await api.post<Record<string, string | number>>("food-photos/sign");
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

export function PhotoField({ value, onChange, onBusy }: { value: string | null; onChange: (url: string | null) => void; onBusy?: (busy: boolean) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const work = (b: boolean) => {
    setBusy(b);
    onBusy?.(b);
  };
  const choose = async (file: File | undefined) => {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return toast.error("Choose a JPG, PNG or WebP photo.");
    if (file.size > MAX_MB * 1024 * 1024) return toast.error(`This photo is too big. Choose one under ${MAX_MB} MB.`);
    work(true);
    try {
      onChange(await upload(file));
    } catch (e) {
      toast.error("Photo not added", { description: (e as Error).message });
    } finally {
      work(false);
    }
  };
  return (
    <div>
      <p className="mb-1.5 text-[13px] font-medium">Photo (optional)</p>
      <div className="flex items-center gap-3">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className="size-16 rounded-md border border-border object-cover" />
        ) : (
          <span className="grid size-16 place-items-center rounded-md border border-dashed border-border-strong text-subtle"><ImagePlus className="size-5" /></span>
        )}
        <Button type="button" size="sm" loading={busy} onClick={() => input.current?.click()}>{value ? "Change photo" : "Add photo"}</Button>
        {value && !busy && <Button type="button" size="sm" variant="ghost" onClick={() => onChange(null)}>Remove</Button>}
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" aria-label="Photo" onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
    </div>
  );
}
