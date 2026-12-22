"use client";
import PageBack from "@/components/navigation/page-back";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { getProfile, saveProfile, type UserProfile } from "@/lib/profile";

const inputClass = "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100";
const blank = (email: string): UserProfile => ({ fullName: "", email, bio: "", location: "", phone: "", profileImage: "", socialLinks: [] });

async function compressImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Please select an image file.");
  if (file.size > 8 * 1024 * 1024) throw new Error("Choose an image smaller than 8 MB.");
  const source = await new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file); const image = new Image();
    image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Could not read this image.")); };
    image.src = url;
  });
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 640 / Math.max(source.width, source.height));
  canvas.width = Math.max(1, Math.round(source.width * scale)); canvas.height = Math.max(1, Math.round(source.height * scale));
  const context = canvas.getContext("2d"); if (!context) throw new Error("Image processing is unavailable.");
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  let quality = 0.82; let result = canvas.toDataURL("image/jpeg", quality);
  while (result.length > 260_000 && quality > 0.42) { quality -= 0.1; result = canvas.toDataURL("image/jpeg", quality); }
  if (result.length > 300_000) throw new Error("This image could not be compressed enough. Please choose another image.");
  return result;
}

export default function ProfileManager({ userId, email, backPath = "/dashboard" }: { userId: string; email: string; backPath?: string }) {
  const [profile, setProfile] = useState<UserProfile>(blank(email));
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState("aurora");
  useEffect(() => { try { setBanner(localStorage.getItem(`portifyBanner:${userId}`) || "aurora"); } catch { /* optional */ } }, [userId]);
  function chooseBanner(id: string) { setBanner(id); try { localStorage.setItem(`portifyBanner:${userId}`, id); } catch { /* optional */ } }
  useEffect(() => {
    let active = true;
    async function load() {
      const local = getProfile(userId);
      try {
        const supabase = createClient(); const { data } = await supabase.auth.getUser();
        const meta = data.user?.user_metadata || {};
        const next: UserProfile = {
          ...blank(email), ...local,
          fullName: String(meta.full_name || local.fullName || ""),
          email,
          bio: String(meta.profile_bio ?? local.bio ?? ""),
          location: String(meta.profile_location ?? local.location ?? ""),
          phone: String(meta.profile_phone ?? local.phone ?? ""),
          profileImage: String(meta.avatar_url || meta.profile_image || local.profileImage || ""),
          socialLinks: Array.isArray(meta.profile_social_links) ? meta.profile_social_links : local.socialLinks || [],
        };
        if (active) { setProfile(next); saveProfile(userId, next); }
      } catch { if (active) setProfile({ ...blank(email), ...local, email }); }
    }
    void load(); return () => { active = false; };
  }, [userId, email]);
  function update<K extends keyof UserProfile>(field: K, value: UserProfile[K]) { setProfile(p => ({ ...p, [field]: value })); setMessage(""); }
  async function handleImage(file?: File) {
    if (!file) return;
    try { update("profileImage", await compressImage(file)); setMessage("Photo selected. Save Profile to apply it to your account."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not process this image."); }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setSaving(true); setMessage("");
    try {
      const supabase = createClient();
      const { data: current, error: userError } = await supabase.auth.getUser();
      if (userError || !current.user || current.user.id !== userId) throw new Error("Your session could not be verified. Please sign in again.");
      const clean = { ...profile, fullName: profile.fullName.trim(), email: current.user.email || email };
      if (!clean.fullName) throw new Error("Please enter your name.");
      // Never put base64 images in user_metadata: it ends up in the auth cookie (HTTP 431).
      if (clean.profileImage.startsWith("data:")) {
        const blob = await (await fetch(clean.profileImage)).blob();
        const path = `${userId}/avatar.jpg`;
        const bucket = supabase.storage.from("avatars");
        const { error: uploadError } = await bucket.upload(path, blob, { upsert: true, contentType: "image/jpeg" });
        if (uploadError) throw uploadError;
        clean.profileImage = `${bucket.getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
      }
      const { error } = await supabase.auth.updateUser({ data: {
        full_name: clean.fullName,
        profile_image: clean.profileImage,
        avatar_url: clean.profileImage,
        profile_bio: clean.bio,
        profile_location: clean.location,
        profile_phone: clean.phone,
        profile_social_links: clean.socialLinks,
      } });
      if (error) throw error;
      saveProfile(userId, clean); setProfile(clean);
      window.dispatchEvent(new CustomEvent("portify-profile-updated", { detail: { userId, fullName: clean.fullName, profileImage: clean.profileImage } }));
      setMessage("Profile saved successfully. Your dashboard will use this name and photo.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save your profile. Please try again."); }
    finally { setSaving(false); }
  }
  const done = [profile.fullName, profile.profileImage, profile.bio, profile.phone, profile.location, profile.socialLinks.some(x => x.url)].filter(Boolean).length;
  const percent = Math.round((done / 6) * 100);
  return <main className="min-h-screen bg-slate-50 px-4 py-8"><div className="mx-auto max-w-4xl">
    <PageBack fallback={backPath} />
    <form onSubmit={submit} className="mt-4 space-y-5">
      <section className="profile-card">
        <div className={`profile-banner banner-${banner}`}>
          <div className="banner-picker" role="group" aria-label="Banner style">{["aurora", "dusk", "forest", "graphite"].map(id => <button key={id} type="button" className={`banner-${id}`} aria-label={`${id} banner`} aria-pressed={banner === id} onClick={() => chooseBanner(id)} />)}</div>
        </div>
        <div className="profile-head">
          <div className="profile-avatar">{profile.profileImage ? <img src={profile.profileImage} alt="Your profile" /> : (profile.fullName || "U").charAt(0).toUpperCase()}</div>
          <div className="min-w-0 flex-1 pt-3"><h1 className="break-words text-2xl font-extrabold text-slate-900">{profile.fullName || "Your name"}</h1><p className="text-sm text-slate-500">{[email, profile.location].filter(Boolean).join(" | ")}</p></div>
          <div className="flex items-center gap-2"><label className="cursor-pointer rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white">Change photo<input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={e => void handleImage(e.target.files?.[0])} /></label>{profile.profileImage && <button type="button" onClick={() => update("profileImage", "")} className="px-2 text-sm font-semibold text-red-600">Remove</button>}</div>
        </div>
        <div className="border-t border-slate-100 px-6 py-4"><div className="flex justify-between text-sm font-semibold text-slate-700"><span>Profile completeness</span><span>{percent}%</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-500 transition-[width] duration-700" style={{ width: `${percent}%` }} /></div></div>
      </section>
      <div className="profile-card space-y-6 p-6 sm:p-8">
        <h2 className="text-lg font-bold text-slate-900">Personal details</h2>
      <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-semibold text-slate-800">Full name<input required maxLength={100} className={`${inputClass} mt-2`} value={profile.fullName} onChange={e => update("fullName", e.target.value)} placeholder="Your full name"/><span className="mt-1 block text-xs font-normal text-slate-400">This name will appear in your dashboard welcome message.</span></label><label className="text-sm font-semibold text-slate-800">Login email<input type="email" readOnly className={`${inputClass} mt-2 cursor-not-allowed bg-slate-100 text-slate-500`} value={email}/><span className="mt-1 block text-xs font-normal text-slate-400">Your signed-in account email.</span></label><label className="text-sm font-semibold text-slate-800">Phone<input className={`${inputClass} mt-2`} value={profile.phone} onChange={e => update("phone", e.target.value)} placeholder="+880..."/></label><label className="text-sm font-semibold text-slate-800">Location<input className={`${inputClass} mt-2`} value={profile.location} onChange={e => update("location", e.target.value)} placeholder="Dhaka, Bangladesh"/></label></div>
      <label className="block text-sm font-semibold text-slate-800">Short bio<textarea rows={4} maxLength={1000} className={`${inputClass} mt-2`} value={profile.bio} onChange={e => update("bio", e.target.value)} placeholder="Tell people about yourself..."/></label>
      <div><div className="flex items-center justify-between gap-3"><h2 className="font-bold text-slate-800">Social links</h2><button type="button" onClick={() => update("socialLinks", [...profile.socialLinks, { platform: "", url: "" }])} className="rounded-lg bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-700">+ Add link</button></div><div className="mt-3 space-y-3">{profile.socialLinks.map((item, i) => <div key={i} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]"><input className={inputClass} placeholder="Platform (LinkedIn)" value={item.platform} onChange={e => update("socialLinks", profile.socialLinks.map((x,j) => j===i ? {...x, platform:e.target.value} : x))}/><input className={inputClass} type="url" placeholder="https://..." value={item.url} onChange={e => update("socialLinks", profile.socialLinks.map((x,j) => j===i ? {...x, url:e.target.value} : x))}/><button type="button" onClick={() => update("socialLinks", profile.socialLinks.filter((_,j) => j!==i))} className="px-2 text-sm font-semibold text-red-600">Remove</button></div>)}</div></div>
      {message && <p role="status" className="rounded-lg bg-brand-50 p-3 text-sm text-brand-800">{message}</p>}
      <button disabled={saving} className="auth-btn">{saving ? "Saving profile…" : "Save profile"}</button>
      </div>
    </form>
  </div></main>;
}
