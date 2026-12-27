import { fail, guard } from "@/lib/http";
import { catalogue } from "@/lib/catalogue";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    guard(request, "home", 30);
    return Response.json(await catalogue());
  } catch (error) { return fail(error); }
}
