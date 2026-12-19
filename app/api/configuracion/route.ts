import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  { auth: { persistSession: false } }
);

export async function GET() {
  try {
    const { data, error } = await supabase
      .from("configuracion")
      .select("*")
      .eq("id", 1)
      .single();

    if (error) {
      return NextResponse.json(
        {
          data: {
            id: 1,
            pedidos_abiertos: true,
            proxima_semana_activa: true,
            mensaje_cierre: null,
          },
        },
        { status: 200 }
      );
    }

    return NextResponse.json({ data });
  } catch (err: unknown) {
    const mensaje = err instanceof Error ? err.message : "Error cargando configuración";
    return NextResponse.json({ error: mensaje }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const updates = await request.json();
    const { error } = await supabase
      .from("configuracion")
      .update(updates)
      .eq("id", 1);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const mensaje = err instanceof Error ? err.message : "Error actualizando configuración";
    return NextResponse.json({ error: mensaje }, { status: 500 });
  }
}