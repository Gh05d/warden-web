const WATCH = /[?&]v=([^&]+)/;
const SHORTS = /shorts\/([^?/]+)/;
const SHORT_LINK = /youtu\.be\/([^?/]+)/;

/** A watch URL from whatever the seed holds: a watch link, a shorts link, a youtu.be link or a bare id. */
export function youtubeWatchUrl(video: string | null | undefined): string | null {
  const s = (video ?? '').trim();
  if (s === '') return null;
  const id = WATCH.exec(s)?.[1] ?? SHORTS.exec(s)?.[1] ?? SHORT_LINK.exec(s)?.[1] ?? s;
  return `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;
}
