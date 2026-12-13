import { formatAdsTxtLine } from "@/lib/ads";

export async function GET() {
  const line = formatAdsTxtLine(process.env.NEXT_PUBLIC_ADSENSE_CLIENT);
  if (!line) {
    return new Response("# AdSense not configured\n", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }

  return new Response(line, {
    status: 200,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=3600",
    },
  });
}
