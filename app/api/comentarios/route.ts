import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  { auth: { persistSession: false } }
);

// Leer comentarios públicos
export async function GET() {
  try {
    const { data, error } = await supabase
      .from("comentarios")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(15);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ data });
  } catch (err: unknown) {
    const mensaje = err instanceof Error ? err.message : "Error cargando comentarios";
    return NextResponse.json({ error: mensaje }, { status: 500 });
  }
}

// Publicar un nuevo comentario
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { error } = await supabase.from("comentarios").insert([body]);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const mensaje = err instanceof Error ? err.message : "Error publicando comentario";
    return NextResponse.json({ error: mensaje }, { status: 500 });
  }
}