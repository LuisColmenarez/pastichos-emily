import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  { auth: { persistSession: false } }
);

// Leer todos los pedidos (para /admin)
export async function GET() {
  try {
    const { data, error } = await supabase
      .from("pedidos")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ data });
  } catch (err: unknown) {
    const mensaje = err instanceof Error ? err.message : "Error cargando pedidos";
    return NextResponse.json({ error: mensaje }, { status: 500 });
  }
}

// Crear nuevo pedido (desde la tienda)
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { error } = await supabase.from("pedidos").insert([body]);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const mensaje = err instanceof Error ? err.message : "Error guardando pedido";
    return NextResponse.json({ error: mensaje }, { status: 500 });
  }
}

// Actualizar estado, nota especial o referencia de pago (desde /admin)
export async function PATCH(request: Request) {
  try {
    const { id, updates } = await request.json();
    if (!id || !updates) {
      return NextResponse.json({ error: "Faltan datos para actualizar" }, { status: 400 });
    }

    const { error } = await supabase
      .from("pedidos")
      .update(updates)
      .eq("id", id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const mensaje = err instanceof Error ? err.message : "Error actualizando pedido";
    return NextResponse.json({ error: mensaje }, { status: 500 });
  }
}