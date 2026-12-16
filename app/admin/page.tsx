"use client";
import React, { useState, useEffect } from "react";

interface Pedido {
  id: number;
  created_at: string;
  cliente_nombre: string;
  telefono: string | null;
  cantidad_600g: number;
  total_pagar: number;
  total_bs: number | null;
  tasa_bcv: number | null;
  modalidad_pago: string | null;
  referencia_pago: string | null;
  direccion: string;
  estado: "pendiente" | "hecho" | "entregado" | "cancelado";
  fecha_entrega: string | null;
  nota_admin: string | null;
}

function obtenerSabadoDeFecha(fechaIso: string): string {
  const fecha = new Date(fechaIso);
  const diaSemana = fecha.getDay();
  let diasFaltantes = (6 - diaSemana + 7) % 7;
  if (diaSemana === 6 && fecha.getHours() >= 13) {
    diasFaltantes = 7;
  }
  const sabado = new Date(fecha);
  sabado.setDate(fecha.getDate() + diasFaltantes);
  return sabado.toLocaleDateString("es-VE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function AdminPedidos() {
  const [autorizado, setAutorizado] = useState(false);
  const [claveInput, setClaveInput] = useState("");
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [sabadoActual, setSabadoActual] = useState<string>("");
  const [semanaSeleccionada, setSemanaSeleccionada] = useState<string>("actual");
  const [filtroEstado, setFiltroEstado] = useState<string>("activos");
  const [cargando, setCargando] = useState(false);

  // Estados para nota especial
  const [editandoNotaId, setEditandoNotaId] = useState<number | null>(null);
  const [textoNota, setTextoNota] = useState<string>("");
  const [guardandoNota, setGuardandoNota] = useState(false);

  const CLAVE_ADMIN = process.env.NEXT_PUBLIC_ADMIN_PASSWORD || "pasticho2026";

  useEffect(() => {
    setSabadoActual(obtenerSabadoDeFecha(new Date().toISOString()));
  }, []);

  useEffect(() => {
    if (autorizado) {
      cargarPedidos();
    }
  }, [autorizado]);

  const cargarPedidos = async () => {
    setCargando(true);
    try {
      const res = await fetch("/api/pedidos", { cache: "no-store" });
      const json = await res.json();

      if (res.ok && json.data) {
        const normalizados = (json.data as Pedido[]).map((p) => ({
          ...p,
          fecha_entrega: p.fecha_entrega || obtenerSabadoDeFecha(p.created_at),
        }));
        setPedidos(normalizados);
      } else {
        alert("Error cargando pedidos: " + (json.error || res.statusText));
      }
    } catch {
      alert("Error de conexión al cargar los pedidos.");
    }
    setCargando(false);
  };

  const actualizarPedidoApi = async (id: number, updates: Partial<Pedido>) => {
    try {
      const res = await fetch("/api/pedidos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, updates }),
      });

      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        alert("Error actualizando pedido: " + (json.error || res.statusText));
        return false;
      }
      return true;
    } catch {
      alert("Error de red al actualizar el pedido.");
      return false;
    }
  };

  const abrirEditorNota = (pedido: Pedido) => {
    setEditandoNotaId(pedido.id);
    setTextoNota(pedido.nota_admin || "");
  };

  const guardarNotaPedido = async (pedidoId: number) => {
    setGuardandoNota(true);
    const notaLimpia = textoNota.trim() || null;

    const ok = await actualizarPedidoApi(pedidoId, { nota_admin: notaLimpia });
    if (ok) {
      setPedidos((prev) =>
        prev.map((p) => (p.id === pedidoId ? { ...p, nota_admin: notaLimpia } : p))
      );
      setEditandoNotaId(null);
    }
    setGuardandoNota(false);
  };

  const registrarPagoManual = async (pedido: Pedido) => {
    const ref = prompt("Ingresa el número de referencia del Pago Móvil recibido:");
    if (!ref || !ref.trim()) return;

    const ok = await actualizarPedidoApi(pedido.id, {
      modalidad_pago: "pagar_ahora",
      referencia_pago: ref.trim(),
    });

    if (ok) {
      setPedidos((prev) =>
        prev.map((p) =>
          p.id === pedido.id
            ? { ...p, modalidad_pago: "pagar_ahora", referencia_pago: ref.trim() }
            : p
        )
      );
    }
  };

  const cambiarEstado = async (pedido: Pedido, nuevoEstado: Pedido["estado"]) => {
    const ok = await actualizarPedidoApi(pedido.id, { estado: nuevoEstado });
    if (ok) {
      setPedidos((prev) =>
        prev.map((p) => (p.id === pedido.id ? { ...p, estado: nuevoEstado } : p))
      );

      if (nuevoEstado === "entregado") {
        enviarWhatsAppAgradecimiento(pedido);
      }
    }
  };

  const formatearTelefonoVenezuela = (tel: string) => {
    const soloNumeros = tel.replace(/\D/g, "");
    if (soloNumeros.startsWith("0")) return "58" + soloNumeros.slice(1);
    if (!soloNumeros.startsWith("58")) return "58" + soloNumeros;
    return soloNumeros;
  };

  const enviarWhatsAppAgradecimiento = (pedido: Pedido) => {
    if (!pedido.telefono) {
      alert("Este pedido no tiene número de teléfono guardado.");
      return;
    }

    const telefonoDestino = formatearTelefonoVenezuela(pedido.telefono);
    const linkOpiniones = `${window.location.origin}/#opiniones`;

    const ePasta = String.fromCodePoint(0x1f35d);
    const eHeart = String.fromCodePoint(0x2764, 0xfe0f);
    const eStar = String.fromCodePoint(0x2b50);

    const mensaje =
      `¡Hola *${pedido.cliente_nombre}*! ${ePasta}\n\n` +
      `Tu pedido de *Los Pastichos de Emily* ya fue *ENTREGADO*. Muchas gracias por tu compra y por apoyarnos ${eHeart}\n\n` +
      `Nos encantaría saber qué te pareció. Puedes dejarnos tu comentario y calificación aquí ${eStar}:\n` +
      `${linkOpiniones}`;

    const url = `https://api.whatsapp.com/send?phone=${telefonoDestino}&text=${encodeURIComponent(
      mensaje
    )}`;

    const esMovil = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (esMovil) {
      window.location.href = url;
    } else {
      window.open(url, "_blank");
    }
  };

  if (!autorizado) {
    return (
      <main className="min-h-screen bg-[#FFF8F0] flex items-center justify-center p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (claveInput === CLAVE_ADMIN) setAutorizado(true);
            else alert("Clave incorrecta");
          }}
          className="w-full max-w-xs bg-white p-6 rounded-3xl shadow-md border border-orange-100 space-y-4 text-center"
        >
          <h1 className="text-lg font-black text-[#B91C1C]">LOS PASTICHOS DE EMILY</h1>
          <p className="text-xs text-gray-500">Acceso Administrador</p>
          <input
            type="password"
            placeholder="Ingresa la clave"
            value={claveInput}
            onChange={(e) => setClaveInput(e.target.value)}
            className="w-full px-4 py-3 rounded-xl bg-[#FFF8F0] border border-orange-200 text-base sm:text-sm text-center focus:outline-none focus:border-[#E63946]"
          />
          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-[#E63946] text-white font-bold text-sm cursor-pointer"
          >
            Entrar
          </button>
        </form>
      </main>
    );
  }

  const semanasUnicas = Array.from(
    new Set([sabadoActual, ...pedidos.map((p) => p.fecha_entrega!)].filter(Boolean))
  );

  const fechaObjetivo =
    semanaSeleccionada === "actual" ? sabadoActual : semanaSeleccionada;

  const pedidosDeLaSemana = pedidos.filter(
    (p) => semanaSeleccionada === "todas" || p.fecha_entrega === fechaObjetivo
  );

  const pedidosFiltrados = pedidosDeLaSemana.filter((p) => {
    if (filtroEstado === "activos") return p.estado === "pendiente" || p.estado === "hecho";
    if (filtroEstado === "todos") return true;
    return p.estado === filtroEstado;
  });

  const pedidosValidosSemana = pedidosDeLaSemana.filter((p) => p.estado !== "cancelado");
  const totalPastichosSemana = pedidosValidosSemana.reduce(
    (acc, p) => acc + p.cantidad_600g,
    0
  );
  const totalDineroSemana = pedidosValidosSemana.reduce(
    (acc, p) => acc + Number(p.total_pagar),
    0
  );

  return (
    <main className="min-h-screen bg-[#FFF8F0] text-[#1F2937] p-4 sm:p-8 flex flex-col items-center">
      <div className="w-full max-w-5xl space-y-5">
        <header className="flex flex-wrap justify-between items-center gap-3">
          <div>
            <h1 className="text-xl font-black text-[#B91C1C]">PEDIDOS POR SEMANA</h1>
            <p className="text-xs text-gray-500">Entregas Sábados desde la 1:00 PM</p>
          </div>
          <button
            onClick={cargarPedidos}
            className="px-3.5 py-2 rounded-xl bg-white border border-orange-200 text-xs font-bold hover:bg-orange-50 cursor-pointer"
          >
            {cargando ? "Actualizando..." : "↻ Actualizar"}
          </button>
        </header>

        {/* Selector de Semana */}
        <div className="bg-white p-4 rounded-3xl border border-orange-100 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-extrabold uppercase tracking-wider text-gray-500">
              Semana de entrega:
            </label>
            <select
              value={semanaSeleccionada}
              onChange={(e) => setSemanaSeleccionada(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#FFF8F0] border border-orange-200 text-xs font-extrabold text-gray-800 focus:outline-none focus:border-[#E63946]"
            >
              <option value="actual">Esta semana (Sáb. {sabadoActual})</option>
              {semanasUnicas
                .filter((s) => s !== sabadoActual)
                .map((sab) => (
                  <option key={sab} value={sab}>
                    Sábado {sab}
                  </option>
                ))}
              <option value="todas">Todas las semanas (Historial)</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="bg-[#FFF8F0] p-3 rounded-2xl border border-orange-100">
              <span className="block text-[11px] text-gray-500 font-semibold">
                Total Pastichos (600g)
              </span>
              <span className="text-xl font-black text-[#E63946]">
                {totalPastichosSemana} unid.
              </span>
            </div>
            <div className="bg-[#FFF8F0] p-3 rounded-2xl border border-orange-100">
              <span className="block text-[11px] text-gray-500 font-semibold">
                Total Venta Estimada
              </span>
              <span className="text-xl font-black text-[#1B8A5A]">
                ${totalDineroSemana}
              </span>
            </div>
          </div>
        </div>

        {/* Filtros de Estado */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {[
            { id: "activos", label: "Por preparar / entregar" },
            { id: "entregado", label: "Entregados" },
            { id: "cancelado", label: "Cancelados" },
            { id: "todos", label: "Todos" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFiltroEstado(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer shrink-0 ${
                filtroEstado === tab.id
                  ? "bg-[#1F2937] text-white"
                  : "bg-white text-gray-600 border border-orange-100"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Lista de Pedidos */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pb-16">
          {pedidosFiltrados.length === 0 ? (
            <div className="col-span-full bg-white p-8 rounded-3xl border border-orange-100 text-center text-sm text-gray-400">
              No hay pedidos en esta vista para la semana seleccionada.
            </div>
          ) : (
            pedidosFiltrados.map((pedido) => {
              const estaPagado =
                pedido.modalidad_pago === "pagar_ahora" && Boolean(pedido.referencia_pago);

              return (
                <div
                  key={pedido.id}
                  className="bg-white p-5 rounded-3xl border border-orange-100 shadow-xs space-y-3"
                >
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-gray-400">#{pedido.id}</span>
                        <span className="text-[11px] font-bold bg-orange-50 text-orange-800 px-2 py-0.5 rounded-md">
                          Sáb. {pedido.fecha_entrega}
                        </span>
                        {estaPagado ? (
                          <span className="text-[11px] font-extrabold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md">
                            ✓ Pagado • Ref: {pedido.referencia_pago}
                          </span>
                        ) : (
                          <span className="text-[11px] font-extrabold bg-rose-100 text-rose-800 px-2 py-0.5 rounded-md">
                            ⏳ Pago pendiente
                          </span>
                        )}
                      </div>
                      <h2 className="font-extrabold text-base text-gray-900 mt-1">
                        {pedido.cliente_nombre}
                      </h2>
                      <p className="text-xs text-gray-500">
                        WhatsApp: {pedido.telefono || "No registrado"}
                      </p>
                    </div>

                    <span
                      className={`text-[11px] font-bold uppercase px-2.5 py-1 rounded-full shrink-0 ${
                        pedido.estado === "pendiente"
                          ? "bg-amber-100 text-amber-800"
                          : pedido.estado === "hecho"
                          ? "bg-blue-100 text-blue-800"
                          : pedido.estado === "entregado"
                          ? "bg-green-100 text-green-800"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {pedido.estado}
                    </span>
                  </div>

                  <div className="bg-[#FFF8F0] p-3.5 rounded-2xl text-xs space-y-1 border border-orange-100/70">
                    <p className="font-extrabold text-gray-800">
                      {pedido.cantidad_600g}x Pasticho 600g — Total: ${pedido.total_pagar}
                      {pedido.total_bs ? ` (Bs. ${pedido.total_bs})` : ""}
                    </p>
                    <p className="text-gray-600">{pedido.direccion}</p>
                  </div>

                  {/* Nota especial */}
                  {editandoNotaId === pedido.id ? (
                    <div className="bg-amber-50/80 p-3 rounded-2xl border border-amber-300 space-y-2">
                      <label className="block text-[11px] font-extrabold uppercase text-amber-900">
                        Nota especial / Cambio de ingrediente:
                      </label>
                      <textarea
                        rows={2}
                        placeholder="Ej. Sin jamón, extra queso, entregar después de las 2pm..."
                        value={textoNota}
                        onChange={(e) => setTextoNota(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-amber-200 text-base sm:text-xs focus:outline-none focus:border-amber-500"
                      />
                      <div className="flex gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => setEditandoNotaId(null)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-600 hover:bg-amber-100 cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          disabled={guardandoNota}
                          onClick={() => guardarNotaPedido(pedido.id)}
                          className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer"
                        >
                          {guardandoNota ? "Guardando..." : "Guardar nota"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    pedido.nota_admin && (
                      <div className="bg-amber-50 border-l-4 border-amber-400 px-3.5 py-2.5 rounded-r-xl flex justify-between items-start gap-2">
                        <div>
                          <span className="block text-[10px] font-black uppercase text-amber-800">
                            Nota especial:
                          </span>
                          <p className="text-xs font-semibold text-amber-950">
                            {pedido.nota_admin}
                          </p>
                        </div>
                        <button
                          onClick={() => abrirEditorNota(pedido)}
                          className="text-[11px] font-bold text-amber-800 underline shrink-0 cursor-pointer"
                        >
                          Editar
                        </button>
                      </div>
                    )
                  )}

                  {/* Botones de Acción */}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {!estaPagado && pedido.estado !== "cancelado" && (
                      <button
                        onClick={() => registrarPagoManual(pedido)}
                        className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs font-bold cursor-pointer"
                      >
                        + Registrar Ref. Pago
                      </button>
                    )}

                    {pedido.estado === "pendiente" && (
                      <button
                        onClick={() => cambiarEstado(pedido, "hecho")}
                        className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                      >
                        Marcar Hecho
                      </button>
                    )}

                    {(pedido.estado === "pendiente" || pedido.estado === "hecho") && (
                      <button
                        onClick={() => cambiarEstado(pedido, "entregado")}
                        className="px-3.5 py-2 rounded-xl bg-[#1B8A5A] hover:bg-[#157048] text-white text-xs font-bold cursor-pointer"
                      >
                        Marcar Entregado + WhatsApp
                      </button>
                    )}

                    {pedido.estado === "entregado" && pedido.telefono && (
                      <button
                        onClick={() => enviarWhatsAppAgradecimiento(pedido)}
                        className="px-3.5 py-2 rounded-xl bg-green-50 text-[#1B8A5A] border border-green-200 text-xs font-bold cursor-pointer"
                      >
                        Reenviar link de comentario
                      </button>
                    )}

                    {editandoNotaId !== pedido.id && (
                      <button
                        onClick={() => abrirEditorNota(pedido)}
                        className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold cursor-pointer"
                      >
                        {pedido.nota_admin ? "Editar nota" : "+ Nota especial"}
                      </button>
                    )}

                    {pedido.estado !== "cancelado" && pedido.estado !== "entregado" && (
                      <button
                        onClick={() => cambiarEstado(pedido, "cancelado")}
                        className="px-3 py-2 rounded-xl text-red-600 hover:bg-red-50 text-xs font-semibold ml-auto cursor-pointer"
                      >
                        Cancelar
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </main>
  );
}