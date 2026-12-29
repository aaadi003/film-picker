import { fail, guard } from "@/lib/http";
import { catalogue, isShelf, loadShelf } from "@/lib/catalogue";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    guard(request, "home", 30);
    const key = new URL(request.url).searchParams.get("shelf");
    if (key === null) return Response.json(await catalogue());
    if (!isShelf(key)) return Response.json({ error: "Unknown collection." }, { status: 400 });
    return Response.json({ movies: await loadShelf(key) });
  } catch (error) { return fail(error); }
}
