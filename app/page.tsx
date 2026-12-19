"use client";
import React, { useState, useEffect } from "react";

interface Comentario {
  id: number;
  nombre: string;
  estrellas: number;
  comentario: string;
  created_at: string;
}

interface ConfiguracionTienda {
  pedidos_abiertos: boolean;
  proxima_semana_activa: boolean;
  mensaje_cierre: string | null;
}

function obtenerProximoSabado(): string {
  const hoy = new Date();
  const diaSemana = hoy.getDay();
  let diasFaltantes = (6 - diaSemana + 7) % 7;

  if (diaSemana === 6 && hoy.getHours() >= 13) {
    diasFaltantes = 7;
  }

  const sabado = new Date(hoy);
  sabado.setDate(hoy.getDate() + diasFaltantes);

  return sabado.toLocaleDateString("es-VE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function normalizarTelefonoVE(tel: string): string | null {
  const soloNumeros = tel.replace(/\D/g, "");
  let limpio = soloNumeros;

  if (limpio.startsWith("0058")) {
    limpio = limpio.slice(2); // queda 58...
  } else if (limpio.startsWith("580")) {
    // Ej: 5804121234567 -> 584121234567
    limpio = "58" + limpio.slice(3);
  } else if (limpio.startsWith("0")) {
    // Ej: 04121234567 -> 584121234567
    limpio = "58" + limpio.slice(1);
  } else if (!limpio.startsWith("58")) {
    // Ej: 4121234567 -> 584121234567
    limpio = "58" + limpio;
  }

  // Debe tener exactamente 12 dígitos: 58 + (412|414|424|416|426|422) + 7 dígitos
  const regexVE = /^58(412|414|424|416|426|422)\d{7}$/;
  return regexVE.test(limpio) ? limpio : null;
}

export default function PastichoStore() {
  // Configuración de disponibilidad (arranca abierta para nunca bloquear la carga)
  const [config, setConfig] = useState<ConfiguracionTienda>({
    pedidos_abiertos: true,
    proxima_semana_activa: true,
    mensaje_cierre: null,
  });

  // Estados del Pedido
  const [cantidad, setCantidad] = useState(1);
  const [nombre, setNombre] = useState("");
  const [telefonoCliente, setTelefonoCliente] = useState("");
  const [direccion, setDireccion] = useState("");
  const [enviando, setEnviando] = useState(false);

  // Estado para mostrar el Resumen previo antes de enviar
  const [mostrarResumen, setMostrarResumen] = useState(false);

  // Estados de Pago Móvil y Tasa BCV
  const [tasaBcv, setTasaBcv] = useState<number>(0);
  const [modalidadPago, setModalidadPago] = useState<"pagar_ahora" | "pagar_luego">("pagar_ahora");
  const [referenciaPago, setReferenciaPago] = useState("");
  const [copiado, setCopiado] = useState(false);

  // Estados de Comentarios y Fecha
  const [fechaSabado, setFechaSabado] = useState<string>("");
  const [comentarios, setComentarios] = useState<Comentario[]>([]);
  const [autorComentario, setAutorComentario] = useState("");
  const [estrellas, setEstrellas] = useState(5);
  const [textoComentario, setTextoComentario] = useState("");
  const [enviandoComentario, setEnviandoComentario] = useState(false);

  // --- DATOS DE LOS PASTICHOS DE EMILY ---
  const NOMBRE_NEGOCIO = "Los Pastichos de Emily";
  const PRECIO_600G = 5;
  const PRECIO_400G = 3.5;
  const TELEFONO_WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "";
  const IMAGEN_PASTICHO = "https://i.ibb.co/S7PgkdHs/image-2026-12-15-205217349.png";

  // Datos Pago Móvil
  const PM_BANCO = "Banco de Venezuela (0102)";
  const PM_CEDULA = "25.521.207";
  const PM_TELEFONO = "0424-4186075";
  // ----------------------------------------

  const totalUsd = cantidad * PRECIO_600G;
  const totalBs = tasaBcv > 0 ? Number((totalUsd * tasaBcv).toFixed(2)) : 0;

  useEffect(() => {
    setFechaSabado(obtenerProximoSabado());
    cargarComentarios();
    cargarConfiguracion();
    obtenerTasaBcv();

    if (window.location.hash === "#opiniones") {
      setTimeout(() => {
        const esMovil = window.innerWidth < 1024;
        const destino = document.getElementById(
          esMovil ? "opiniones-movil" : "opiniones"
        );
        destino?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 400);
    }
  }, []);

  const cargarConfiguracion = async () => {
    try {
      const res = await fetch("/api/configuracion", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      if (json.data) {
        setConfig(json.data);
      }
    } catch (err) {
      console.error("Error cargando configuración:", err);
    }
  };

  const obtenerTasaBcv = async () => {
    try {
      const res = await fetch("https://ve.dolarapi.com/v1/dolares/oficial");
      const data = await res.json();
      if (data && data.promedio) {
        setTasaBcv(Number(data.promedio));
      }
    } catch (err) {
      console.error("No se pudo obtener tasa automática:", err);
    }
  };

  const cargarComentarios = async () => {
    try {
      const res = await fetch("/api/comentarios", { cache: "no-store" });
      const json = await res.json();
      if (json.data) {
        setComentarios(json.data);
      }
    } catch (err) {
      console.error("Error cargando comentarios:", err);
    }
  };

  const copiarDatosPagoMovil = () => {
    const textoCopiar = `Banco de Venezuela\nCédula: 25521207\nTeléfono: 04244186075${
      totalBs > 0 ? `\nMonto: Bs. ${totalBs}` : ""
    }`;
    navigator.clipboard.writeText(textoCopiar);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2500);
  };

  const abrirWhatsAppConsulta = () => {
    if (!TELEFONO_WHATSAPP) {
      alert("Falta configurar NEXT_PUBLIC_WHATSAPP_NUMBER en las variables de entorno.");
      return;
    }

    const mensaje = config.proxima_semana_activa
      ? `¡Hola *${NOMBRE_NEGOCIO}*! Vi que ya cerraron los pedidos por la página, ¿tienen disponibilidad o cuándo abren la próxima semana?`
      : `¡Hola *${NOMBRE_NEGOCIO}*! Quisiera consultar cuándo vuelven a abrir los pedidos para el próximo sábado.`;

    const url = `https://api.whatsapp.com/send?phone=${TELEFONO_WHATSAPP}&text=${encodeURIComponent(
      mensaje
    )}`;

    const esMovil = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (esMovil) {
      window.location.href = url;
    } else {
      window.open(url, "_blank");
    }
  };

  const abrirVistaResumen = (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!nombre.trim() || !direccion.trim() || !telefonoCliente.trim()) return;

    const telValido = normalizarTelefonoVE(telefonoCliente);
    if (!telValido) {
      alert(
        "Por favor ingresa un número de WhatsApp válido de Venezuela (ej. 04121234567, 414-123-4567 o +58 424 1234567)."
      );
      return;
    }

    if (modalidadPago === "pagar_ahora" && !referenciaPago.trim()) {
      alert("Por favor ingresa el número de referencia del Pago Móvil.");
      return;
    }
    setMostrarResumen(true);
  };

  const confirmarYEnviarWhatsApp = async () => {
    if (!TELEFONO_WHATSAPP) {
      alert("Falta configurar NEXT_PUBLIC_WHATSAPP_NUMBER en las variables de entorno.");
      return;
    }

    setEnviando(true);

    const respuesta = await fetch("/api/pedidos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cliente_nombre: nombre.trim(),
        telefono: normalizarTelefonoVE(telefonoCliente) ?? telefonoCliente.trim(),
        cantidad_600g: cantidad,
        total_pagar: totalUsd,
        total_bs: totalBs > 0 ? totalBs : null,
        tasa_bcv: tasaBcv > 0 ? tasaBcv : null,
        modalidad_pago: modalidadPago,
        referencia_pago: modalidadPago === "pagar_ahora" ? referenciaPago.trim() : null,
        direccion: direccion.trim(),
        estado: "pendiente",
        fecha_entrega: fechaSabado,
      }),
    });

    if (!respuesta.ok) {
      const dataError = await respuesta.json().catch(() => ({}));
      alert("Error guardando pedido: " + (dataError.error || respuesta.statusText));
      setEnviando(false);
      return;
    }

    const ePasta = String.fromCodePoint(0x1f35d);
    const eUser = String.fromCodePoint(0x1f464);
    const eBox = String.fromCodePoint(0x1f4e6);
    const eMoney = String.fromCodePoint(0x1f4b5);
    const eCheck = String.fromCodePoint(0x2705);
    const eClock = String.fromCodePoint(0x23f3);
    const ePin = String.fromCodePoint(0x1f4cd);
    const eCal = String.fromCodePoint(0x1f5d3);

    const detallePago =
      modalidadPago === "pagar_ahora"
        ? `${eCheck} *Pago:* Reportado (Pago Móvil)\n` +
          `🔢 *Ref:* ${referenciaPago.trim()}\n` +
          (totalBs > 0 ? `🇻🇪 *Monto Bs:* Bs. ${totalBs} (Tasa BCV: ${tasaBcv})\n` : "")
        : `${eClock} *Pago:* Pendiente (Paga luego)\n`;

    const textoPlano =
      `${ePasta} *NUEVO PEDIDO - ${NOMBRE_NEGOCIO.toUpperCase()}* ${ePasta}\n\n` +
      `${eUser} *Cliente:* ${nombre.trim()}\n` +
      `${eBox} *Pedido:* ${cantidad}x Pasticho 600g ($${PRECIO_600G} c/u)\n` +
      `${eMoney} *Total USD:* $${totalUsd}\n` +
      detallePago +
      `${ePin} *Dirección:* ${direccion.trim()}\n` +
      `${eCal} *Entrega:* Sábado ${fechaSabado} (a partir de la 1:00 PM)`;

    const url = `https://api.whatsapp.com/send?phone=${TELEFONO_WHATSAPP}&text=${encodeURIComponent(
      textoPlano
    )}`;

    setEnviando(false);
    setMostrarResumen(false);

    const esMovil = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (esMovil) {
      window.location.href = url;
    } else {
      window.open(url, "_blank");
    }
  };

  const manejarComentario = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!autorComentario.trim() || !textoComentario.trim()) return;

    setEnviandoComentario(true);

    try {
      const res = await fetch("/api/comentarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: autorComentario.trim(),
          estrellas,
          comentario: textoComentario.trim(),
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        alert("No se pudo publicar el comentario: " + (errData.error || res.statusText));
      } else {
        setAutorComentario("");
        setTextoComentario("");
        setEstrellas(5);
        await cargarComentarios();
      }
    } catch {
      alert("Error de conexión al publicar el comentario.");
    }

    setEnviandoComentario(false);
  };

  const tiendaAbierta = config.pedidos_abiertos && config.proxima_semana_activa;

  return (
    <main className="min-h-screen bg-gradient-to-b from-orange-100/80 via-[#FFF8F0] to-[#FFF8F0] text-[#1F2937] flex flex-col items-center p-4 sm:p-8 lg:py-10 pb-24">
      {/* ENCABEZADO SUPERIOR */}
      <header className="w-full max-w-5xl flex flex-col items-center text-center mb-6 lg:mb-8 space-y-2">
        <div className="inline-flex items-center gap-1.5 bg-amber-400/20 border border-amber-400/50 text-amber-900 text-xs font-extrabold px-4 py-1.5 rounded-full shadow-2xs">
          <span
            className={`w-2 h-2 rounded-full ${
              tiendaAbierta ? "bg-[#E63946] animate-pulse" : "bg-amber-600"
            }`}
          ></span>
          {tiendaAbierta
            ? "ENTREGAS SÁBADOS • A PARTIR DE LA 1:00 PM"
            : !config.proxima_semana_activa
            ? "PAUSA DE HORNEADO • PRÓXIMAMENTE REABRIMOS"
            : "PEDIDOS CERRADOS POR ESTA SEMANA"}
        </div>
        <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-[#B91C1C] drop-shadow-2xs">
          {NOMBRE_NEGOCIO}
        </h1>
        <p className="text-xs sm:text-sm font-medium text-amber-900/75 max-w-lg">
          Capas perfectas, full carne, salsa bechamel casera y queso gratinado
        </p>
      </header>

      {/* CONTENEDOR PRINCIPAL */}
      <div className="w-full max-w-md lg:max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* COLUMNA IZQUIERDA (Foto del producto + Reseñas en Desktop) */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-white rounded-[2rem] shadow-xl shadow-orange-950/10 border border-orange-100 overflow-hidden">
            <div className="relative h-72 sm:h-80 lg:h-96 w-full bg-amber-100 group overflow-hidden">
              <img
                src={IMAGEN_PASTICHO}
                alt="Los Pastichos de Emily"
                className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />

              <div className="absolute top-3.5 right-3.5 bg-[#E63946] text-white text-[11px] font-black uppercase tracking-wider px-3 py-1 rounded-full shadow-md">
                Receta Artesanal
              </div>

              <div className="absolute bottom-4 left-5 right-5 flex justify-between items-end text-white">
                <div>
                  <p className="text-[11px] uppercase tracking-widest text-amber-300 font-bold">
                    {tiendaAbierta && fechaSabado
                      ? `Entrega: Sábado ${fechaSabado}`
                      : "Entregas los sábados"}
                  </p>
                  <h2 className="text-xl sm:text-2xl font-extrabold leading-tight">
                    Pasticho Clásico Horneado
                  </h2>
                </div>
                <div className="bg-amber-400 text-gray-950 font-black text-lg sm:text-xl px-3.5 py-1 rounded-xl shadow-md">
                  ${PRECIO_600G}
                </div>
              </div>
            </div>
          </div>

          {/* SECCIÓN DE COMENTARIOS (Desktop) */}
          <section id="opiniones" className="hidden lg:block space-y-4">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-base font-black text-gray-800">
                Lo que dicen nuestros clientes
              </h2>
              <span className="text-xs font-extrabold text-amber-800 bg-amber-300/40 px-3 py-1 rounded-full">
                ★ 5.0 ({comentarios.length})
              </span>
            </div>

            {comentarios.length === 0 ? (
              <div className="bg-white p-4 rounded-2xl border border-orange-100 text-center text-xs text-gray-400">
                Cargando opiniones de nuestros comensales...
              </div>
            ) : (
              <div className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory scroll-smooth">
                {comentarios.map((item) => (
                  <div
                    key={item.id}
                    className="w-[75%] shrink-0 snap-center bg-white p-4 rounded-2xl border border-orange-100 shadow-sm flex flex-col justify-between space-y-2"
                  >
                    <div>
                      <div className="flex justify-between items-center mb-1.5">
                        <span className="font-extrabold text-sm text-gray-900 truncate pr-2">
                          {item.nombre}
                        </span>
                        <span className="text-amber-400 text-sm tracking-wider shrink-0">
                          {"★".repeat(item.estrellas)}
                          <span className="text-gray-200">
                            {"★".repeat(5 - item.estrellas)}
                          </span>
                        </span>
                      </div>
                      <p className="text-xs text-gray-600 leading-relaxed line-clamp-3">
                        &ldquo;{item.comentario}&rdquo;
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <form
              onSubmit={manejarComentario}
              className="bg-white p-5 rounded-[2rem] border border-orange-100 shadow-sm space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-gray-500">
                  ¿Ya los probaste? Déjanos tu opinión
                </span>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setEstrellas(num)}
                      className={`text-xl transition cursor-pointer ${
                        num <= estrellas ? "text-amber-400 scale-110" : "text-gray-200"
                      }`}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  placeholder="Tu nombre"
                  value={autorComentario}
                  onChange={(e) => setAutorComentario(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF8F0]/60 border border-orange-200/80 text-xs focus:outline-none focus:border-[#E63946] focus:bg-white transition"
                />
                <input
                  type="text"
                  required
                  placeholder="Tu comentario sobre el pasticho..."
                  value={textoComentario}
                  onChange={(e) => setTextoComentario(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF8F0]/60 border border-orange-200/80 text-xs focus:outline-none focus:border-[#E63946] focus:bg-white transition"
                />
              </div>

              <button
                type="submit"
                disabled={enviandoComentario}
                className="w-full py-2.5 rounded-xl bg-[#E63946] hover:bg-[#c92a37] text-white font-extrabold text-xs shadow-sm transition cursor-pointer"
              >
                {enviandoComentario ? "Publicando..." : "Publicar mi comentario"}
              </button>
            </form>
          </section>
        </div>

        {/* COLUMNA DERECHA (Formulario de Pedido o Tarjeta de Cierre) */}
        <div className="lg:col-span-6">
          {!tiendaAbierta ? (
            <div className="bg-white rounded-[2rem] shadow-xl shadow-orange-950/10 border border-amber-200/80 overflow-hidden">
              <div className="bg-gradient-to-br from-[#B91C1C] via-[#C82D32] to-amber-700 p-7 text-center text-white space-y-2">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-white/15 backdrop-blur-xs border border-white/25 flex items-center justify-center text-2xl shadow-inner">
                  {!config.proxima_semana_activa ? "🍝" : "🔥"}
                </div>
                <h2 className="text-2xl font-black tracking-tight">
                  {!config.proxima_semana_activa
                    ? "Hacemos una breve pausa"
                    : "¡Cupos agotados por ahora!"}
                </h2>
                <p className="text-xs sm:text-sm text-amber-100 max-w-sm mx-auto leading-relaxed">
                  {!config.proxima_semana_activa
                    ? "La próxima semana no estaremos horneando ni recibiendo reservas. Muy pronto volveremos con el sabor artesanal de siempre."
                    : "Hemos cerrado el registro de pedidos para cuidar la frescura y calidad de cada bandeja."}
                </p>
              </div>

              <div className="p-6 sm:p-7 space-y-5 text-center">
                {config.mensaje_cierre && (
                  <div className="bg-[#FFF8F0] border border-amber-200/80 rounded-2xl p-4 text-sm font-medium text-amber-950">
                    &ldquo;{config.mensaje_cierre}&rdquo;
                  </div>
                )}

                <div className="space-y-1">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-gray-400">
                    ¿Quieres saber si queda algún cupo o cuándo volvemos?
                  </p>
                  <p className="text-xs text-gray-500">
                    Escríbenos directamente por WhatsApp y te avisaremos apenas abramos
                    el próximo horneado.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={abrirWhatsAppConsulta}
                  className="w-full py-4 px-5 rounded-2xl bg-[#1B8A5A] hover:bg-[#157048] active:scale-[0.99] text-white font-black text-sm sm:text-base shadow-lg shadow-emerald-900/20 transition cursor-pointer"
                >
                  Consultar por WhatsApp
                </button>

                <p className="text-[11px] text-gray-400">
                  Mientras tanto, puedes leer las opiniones de quienes ya nos probaron o
                  dejarnos tu reseña aquí abajo.
                </p>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-[2rem] shadow-xl shadow-orange-950/10 border border-orange-100 p-6 sm:p-7">
              <form onSubmit={abrirVistaResumen} className="space-y-5">
                {/* 1. Tamaño */}
                <div>
                  <div className="flex justify-between items-center mb-2.5">
                    <label className="text-xs font-extrabold uppercase tracking-wider text-gray-500">
                      1. Elige el tamaño
                    </label>
                    {fechaSabado && (
                      <span className="text-[11px] font-semibold text-[#1B8A5A]">
                        ● Sábado {fechaSabado} (1:00 PM)
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="relative border-2 border-[#E63946] bg-gradient-to-br from-red-50 to-orange-50/70 rounded-2xl p-3.5 shadow-xs">
                      <span className="absolute -top-2.5 left-3 bg-[#E63946] text-white text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full">
                        Disponible
                      </span>
                      <div className="flex justify-between items-center mt-1">
                        <span className="font-black text-xl text-gray-900">+600 gr</span>
                        <span className="w-4 h-4 rounded-full border-4 border-[#E63946] bg-white"></span>
                      </div>
                      <div className="mt-2 flex items-baseline gap-1">
                        <span className="text-2xl font-black text-[#E63946]">
                          ${PRECIO_600G}
                        </span>
                        <span className="text-[11px] text-gray-500 font-medium">/ unid.</span>
                      </div>
                    </div>

                    <div className="relative border border-gray-200 bg-gray-100/80 rounded-2xl p-3.5 opacity-60 cursor-not-allowed select-none">
                      <span className="absolute -top-2.5 left-3 bg-gray-500 text-white text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full">
                        Agotado
                      </span>
                      <div className="flex justify-between items-center mt-1">
                        <span className="font-bold text-xl text-gray-500 line-through">
                          400 gr
                        </span>
                      </div>
                      <div className="mt-2 flex items-baseline gap-1">
                        <span className="text-xl font-bold text-gray-400">
                          ${PRECIO_400G}
                        </span>
                        <span className="text-[10px] text-gray-400">pronto</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. Cantidad */}
                <div className="flex items-center justify-between bg-[#FFF8F0] px-4 py-3 rounded-2xl border border-orange-200/70">
                  <div>
                    <span className="block font-extrabold text-sm text-gray-800">
                      2. ¿Cuántos quieres?
                    </span>
                    <span className="text-[11px] text-gray-500">
                      {cantidad} {cantidad === 1 ? "bandeja de 600g" : "bandejas de 600g"}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setCantidad(Math.max(1, cantidad - 1))}
                      className="w-10 h-10 rounded-xl bg-white border border-orange-200 text-[#E63946] font-black text-xl flex items-center justify-center shadow-2xs hover:bg-red-50 active:scale-95 transition cursor-pointer"
                    >
                      -
                    </button>
                    <span className="font-black text-xl w-6 text-center text-gray-900">
                      {cantidad}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCantidad(cantidad + 1)}
                      className="w-10 h-10 rounded-xl bg-[#E63946] text-white font-black text-xl flex items-center justify-center shadow-xs hover:bg-[#c92a37] active:scale-95 transition cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* 3. Datos de Entrega */}
                <div className="space-y-3">
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-gray-500">
                    3. Datos para la entrega
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="Tu nombre y apellido"
                      value={nombre}
                      onChange={(e) => setNombre(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl bg-[#FFF8F0]/60 border border-orange-200/80 text-base sm:text-sm focus:outline-none focus:border-[#E63946] focus:bg-white transition"
                    />
                    <input
                      type="tel"
                      required
                      placeholder="WhatsApp (Ej. 04141234567)"
                      value={telefonoCliente}
                      onChange={(e) => setTelefonoCliente(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl bg-[#FFF8F0]/60 border border-orange-200/80 text-base sm:text-sm focus:outline-none focus:border-[#E63946] focus:bg-white transition"
                    />
                  </div>
                  <textarea
                    required
                    rows={2}
                    placeholder="Dirección exacta de entrega (Urbanización, calle, punto de referencia)"
                    value={direccion}
                    onChange={(e) => setDireccion(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-[#FFF8F0]/60 border border-orange-200/80 text-base sm:text-sm focus:outline-none focus:border-[#E63946] focus:bg-white transition scroll-mb-24"
                  />
                </div>

                {/* 4. Modalidad de Pago */}
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-extrabold uppercase tracking-wider text-gray-500">
                      4. Forma de pago
                    </label>
                    {tasaBcv > 0 && (
                      <span className="text-[11px] font-bold bg-blue-50 text-blue-800 px-2.5 py-0.5 rounded-full border border-blue-200">
                        Tasa BCV: Bs. {tasaBcv.toFixed(2)}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setModalidadPago("pagar_ahora")}
                      className={`p-3 rounded-2xl border-2 text-left transition cursor-pointer ${
                        modalidadPago === "pagar_ahora"
                          ? "border-[#1B8A5A] bg-emerald-50/60"
                          : "border-gray-200 bg-white opacity-75 hover:opacity-100"
                      }`}
                    >
                      <span className="block font-extrabold text-xs text-gray-900">
                        Pagar y reportar
                      </span>
                      <span className="block text-[10px] text-gray-500 mt-0.5">
                        Pago Móvil ahora
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setModalidadPago("pagar_luego")}
                      className={`p-3 rounded-2xl border-2 text-left transition cursor-pointer ${
                        modalidadPago === "pagar_luego"
                          ? "border-[#E63946] bg-red-50/40"
                          : "border-gray-200 bg-white opacity-75 hover:opacity-100"
                      }`}
                    >
                      <span className="block font-extrabold text-xs text-gray-900">
                        Solo encargar
                      </span>
                      <span className="block text-[10px] text-gray-500 mt-0.5">
                        Pagar más tarde
                      </span>
                    </button>
                  </div>

                  {modalidadPago === "pagar_ahora" && (
                    <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-4 space-y-3">
                      <div className="flex justify-between items-start">
                        <div className="space-y-0.5 text-xs text-blue-950">
                          <p className="font-black text-blue-900 uppercase text-[11px]">
                            Datos Pago Móvil • Tasa BCV
                          </p>
                          <p>
                            <strong>Banco:</strong> {PM_BANCO}
                          </p>
                          <p>
                            <strong>Cédula:</strong> {PM_CEDULA}
                          </p>
                          <p>
                            <strong>Teléfono:</strong> {PM_TELEFONO}
                          </p>
                          {totalBs > 0 && (
                            <p className="pt-1 text-sm font-black text-[#1B8A5A]">
                              Monto a transferir: Bs. {totalBs.toLocaleString("es-VE")}
                            </p>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={copiarDatosPagoMovil}
                          className="px-2.5 py-1.5 rounded-xl bg-white border border-blue-200 text-blue-800 text-[11px] font-extrabold shadow-2xs hover:bg-blue-100 active:scale-95 transition cursor-pointer shrink-0"
                        >
                          {copiado ? "¡Copiado!" : "Copiar datos"}
                        </button>
                      </div>

                      <div>
                        <input
                          type="text"
                          required={modalidadPago === "pagar_ahora"}
                          placeholder="Ingresa N° de referencia (últimos 4-6 dígitos)"
                          value={referenciaPago}
                          onChange={(e) => setReferenciaPago(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-blue-200 text-base sm:text-xs font-bold text-gray-900 focus:outline-none focus:border-[#1B8A5A]"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Botón Resumen */}
                <button
                  type="submit"
                  className="w-full py-4 px-5 rounded-2xl bg-[#E63946] hover:bg-[#c92a37] active:scale-[0.99] text-white font-black text-base shadow-lg shadow-red-900/20 transition-all flex items-center justify-between cursor-pointer"
                >
                  <span>Revisar resumen del pedido</span>
                  <div className="text-right leading-tight bg-white/20 px-3 py-1 rounded-xl">
                    <span className="block text-sm font-extrabold">${totalUsd}</span>
                    {totalBs > 0 && (
                      <span className="block text-[10px] font-semibold text-red-100">
                        Bs. {totalBs.toLocaleString("es-VE")}
                      </span>
                    )}
                  </div>
                </button>
              </form>
            </div>
          )}
        </div>

        {/* SECCIÓN DE COMENTARIOS (Móvil) */}
        <section id="opiniones-movil" className="lg:hidden w-full space-y-4">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-base font-black text-gray-800">
              Lo que dicen nuestros clientes
            </h2>
            <span className="text-xs font-extrabold text-amber-800 bg-amber-300/40 px-3 py-1 rounded-full">
              ★ 5.0 ({comentarios.length})
            </span>
          </div>

          {comentarios.length === 0 ? (
            <div className="bg-white p-4 rounded-2xl border border-orange-100 text-center text-xs text-gray-400">
              Cargando opiniones de nuestros comensales...
            </div>
          ) : (
            <div className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory scroll-smooth">
              {comentarios.map((item) => (
                <div
                  key={item.id}
                  className="w-[82%] shrink-0 snap-center bg-white p-4 rounded-2xl border border-orange-100 shadow-sm flex flex-col justify-between space-y-2"
                >
                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <span className="font-extrabold text-sm text-gray-900 truncate pr-2">
                        {item.nombre}
                      </span>
                      <span className="text-amber-400 text-sm tracking-wider shrink-0">
                        {"★".repeat(item.estrellas)}
                        <span className="text-gray-200">
                          {"★".repeat(5 - item.estrellas)}
                        </span>
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 leading-relaxed line-clamp-3">
                      &ldquo;{item.comentario}&rdquo;
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={manejarComentario}
            className="bg-white p-5 rounded-[2rem] border border-orange-100 shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-gray-500">
                ¿Ya los probaste? Déjanos tu opinión
              </span>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setEstrellas(num)}
                    className={`text-xl transition cursor-pointer ${
                      num <= estrellas ? "text-amber-400 scale-110" : "text-gray-200"
                    }`}
                  >
                    ★
                  </button>
                ))}
              </div>
            </div>

            <input
              type="text"
              required
              placeholder="Tu nombre"
              value={autorComentario}
              onChange={(e) => setAutorComentario(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF8F0]/60 border border-orange-200/80 text-base sm:text-xs focus:outline-none focus:border-[#E63946] focus:bg-white transition"
            />

            <textarea
              required
              rows={2}
              placeholder="Cuéntanos qué tal estuvo el pasticho..."
              value={textoComentario}
              onChange={(e) => setTextoComentario(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF8F0]/60 border border-orange-200/80 text-base sm:text-xs focus:outline-none focus:border-[#E63946] focus:bg-white transition"
            />

            <button
              type="submit"
              disabled={enviandoComentario}
              className="w-full py-3 rounded-xl bg-[#E63946] hover:bg-[#c92a37] text-white font-extrabold text-xs shadow-sm transition cursor-pointer"
            >
              {enviandoComentario ? "Publicando..." : "Publicar mi comentario"}
            </button>
          </form>
        </section>
      </div>

      {/* MODAL DE RESUMEN PREVIO A ENVIAR POR WHATSAPP */}
      {mostrarResumen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-[2rem] shadow-2xl border border-orange-100 p-6 space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="text-center border-b border-orange-100 pb-3">
              <span className="text-[11px] font-black uppercase tracking-wider text-[#E63946]">
                Confirmación de Encargo
              </span>
              <h3 className="text-xl font-black text-gray-900 mt-0.5">
                Resumen de tu Pedido
              </h3>
            </div>

            <div className="bg-[#FFF8F0] p-4 rounded-2xl border border-orange-200/70 space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-500 font-semibold">Cliente:</span>
                <span className="font-extrabold text-gray-900 text-right">{nombre}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500 font-semibold">WhatsApp:</span>
                <span className="font-bold text-gray-800">{telefonoCliente}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500 font-semibold">Producto:</span>
                <span className="font-extrabold text-gray-900">
                  {cantidad}x Pasticho 600g
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500 font-semibold">Entrega:</span>
                <span className="font-bold text-[#1B8A5A]">
                  Sábado {fechaSabado} (1:00 PM)
                </span>
              </div>
              <div className="pt-1 border-t border-orange-200/60">
                <span className="block text-gray-500 font-semibold mb-0.5">Dirección:</span>
                <span className="font-medium text-gray-800">{direccion}</span>
              </div>
            </div>

            <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200 space-y-1.5 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-gray-600 font-bold">Total a pagar:</span>
                <span className="text-lg font-black text-gray-900">
                  ${totalUsd}{" "}
                  {totalBs > 0 && (
                    <span className="text-xs font-bold text-[#1B8A5A]">
                      (Bs. {totalBs.toLocaleString("es-VE")})
                    </span>
                  )}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-500 font-semibold">Estado del pago:</span>
                {modalidadPago === "pagar_ahora" ? (
                  <span className="font-extrabold text-emerald-700">
                    ✓ Reportado (Ref: {referenciaPago})
                  </span>
                ) : (
                  <span className="font-bold text-amber-700">
                    Pendiente (Pagar luego)
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                disabled={enviando}
                onClick={() => setMostrarResumen(false)}
                className="w-full sm:w-1/3 py-3.5 rounded-2xl border border-gray-200 text-gray-700 font-bold text-xs hover:bg-gray-50 cursor-pointer"
              >
                Editar datos
              </button>
              <button
                type="button"
                disabled={enviando}
                onClick={confirmarYEnviarWhatsApp}
                className="w-full sm:w-2/3 py-3.5 px-4 rounded-2xl bg-[#1B8A5A] hover:bg-[#157048] text-white font-black text-xs sm:text-sm shadow-md transition cursor-pointer"
              >
                {enviando ? "Guardando y abriendo..." : "Confirmar y Enviar por WhatsApp"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}