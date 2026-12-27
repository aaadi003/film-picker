import { z } from "zod";
import { REGIONS } from "@/lib/constants";
import { fail, guard } from "@/lib/http";
import { tmdb } from "@/lib/tmdb";

interface Service {
  provider_id: number;
  provider_name: string;
  logo_path: string | null;
  display_priorities?: Record<string, number>;
}

export async function GET(request: Request) {
  try {
    guard(request, "providers", 30);
    const region = z.string().refine(value => REGIONS.some(([r]) => r === value), "Choose a region from your profile.")
      .parse(new URL(request.url).searchParams.get("region"));
    const { results } = await tmdb<{ results: Service[] }>("/watch/providers/movie", { watch_region: region }, 86400);
    const priority = (service: Service) => service.display_priorities?.[region] ?? 999;
    return Response.json(results.sort((a, b) => priority(a) - priority(b))
      .map(s => ({ id: s.provider_id, name: s.provider_name, logoPath: s.logo_path })));
  } catch (error) { return fail(error); }
}
