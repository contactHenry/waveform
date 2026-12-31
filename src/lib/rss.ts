"use client";

export interface FeedEpisode { title: string; url: string; date?: string; duration?: string }
export class FetchBlocked extends Error {}

const AUDIO_EXT = /\.(mp3|m4a|wav|aac|flac|ogg|oga|opus)(\?|#|$)/i;

async function get(url: string) {
  let res: Response;
  try { res = await fetch(url, { mode: "cors" }); }
  catch { throw new FetchBlocked("That site doesn’t let browsers download its files directly. Download the episode and upload the file instead."); }
  if (!res.ok) throw new Error(`The link answered with an error (${res.status}). Check it opens in your browser.`);
  return res;
}

/** A link is either a podcast RSS feed (returns episodes) or a direct audio file (returns the blob). */
export async function resolveLink(raw: string): Promise<{ kind: "audio"; blob: Blob; name: string } | { kind: "feed"; title: string; episodes: FeedEpisode[] }> {
  let url: URL;
  try { url = new URL(raw.trim()); } catch { throw new Error("That doesn’t look like a link. Paste a full address starting with https://"); }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Only web links (https://) work here.");
  if (AUDIO_EXT.test(url.pathname)) return { kind: "audio", ...(await fetchAudio(url.href)) };
  const res = await get(url.href);
  const type = res.headers.get("content-type") ?? "";
  if (type.startsWith("audio/")) return { kind: "audio", blob: await res.blob(), name: decodeURIComponent(url.pathname.split("/").pop() || "episode.mp3") };
  const text = await res.text();
  const doc = new DOMParser().parseFromString(text, "application/xml");
  if (doc.querySelector("parsererror") || !doc.querySelector("channel")) throw new Error("We couldn’t find a podcast feed at that link. Paste the RSS feed address or a direct audio link.");
  const episodes: FeedEpisode[] = [...doc.querySelectorAll("item")].slice(0, 12).flatMap((it) => {
    const enc = it.querySelector("enclosure");
    const u = enc?.getAttribute("url");
    if (!u) return [];
    return [{ title: it.querySelector("title")?.textContent?.trim() || "Untitled episode", url: u, date: it.querySelector("pubDate")?.textContent ?? undefined, duration: it.getElementsByTagName("itunes:duration")[0]?.textContent ?? undefined }];
  });
  if (!episodes.length) throw new Error("That feed has no episodes with audio files.");
  return { kind: "feed", title: doc.querySelector("channel > title")?.textContent?.trim() || "Podcast", episodes };
}

export async function fetchAudio(href: string) {
  const res = await get(href);
  const blob = await res.blob();
  const name = decodeURIComponent(new URL(href).pathname.split("/").pop() || "episode.mp3");
  return { blob, name };
}
