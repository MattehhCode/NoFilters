const YOUTUBE_VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
]);

export function getYouTubeVideoId(value: string): string | null {
  const input = value.trim();
  if (input.length === 11 && YOUTUBE_VIDEO_ID.test(input)) return input;

  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return null;
  }

  if (url.protocol !== "https:") return null;
  const host = url.hostname.toLowerCase();
  const path = url.pathname.split("/").filter(Boolean);
  let videoId: string | null = null;

  if (host === "youtu.be" && path.length === 1) {
    videoId = path[0];
  } else if (YOUTUBE_HOSTS.has(host) && url.pathname === "/watch") {
    videoId = url.searchParams.get("v");
  } else if (
    YOUTUBE_HOSTS.has(host) &&
    path.length === 2 &&
    ["embed", "shorts", "live"].includes(path[0])
  ) {
    videoId = path[1];
  }

  return videoId && videoId.length === 11 && YOUTUBE_VIDEO_ID.test(videoId) ? videoId : null;
}
