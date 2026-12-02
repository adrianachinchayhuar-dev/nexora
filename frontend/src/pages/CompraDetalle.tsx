import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  ArrowLeft,
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  CircleAlert,
  EyeOff,
  HelpCircle,
  LogOut,
  Megaphone,
  MessageCircle,
  PackageCheck,
  ShieldCheck,
  Star,
  TriangleAlert,
  Truck,
  Users,
  XCircle,
} from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CargandoLista, ErrorCarga, Girando } from "@/components/comun";
import { TEXTO_ENTREGA, estadoSimple } from "@/components/compra";
import { MensajesDeCompra } from "@/components/mensajes";
import { get, post } from "@/lib/api";
import {
  ESTADO_INCIDENCIA,
  ETIQUETA_AHORRO,
  MOTIVOS_INCIDENCIA,
  fechaConDia,
  fechaCorta,
  haceTiempo,
  rangoCorto,
  relativo,
  singular,
  soles,
} from "@/lib/formato";
import type { Ahorro, Compra, EntregaEstado } from "@/lib/tipos";
import { cn } from "@/lib/utils";
import { EVENTO_ACTUALIZAR } from "@/lib/useApi";

/** Ahorro en una sola línea corta. */
function LineaAhorro({ ahorro, unidad, si }: { ahorro: Ahorro; unidad: string; si: boolean }) {
  const etiqueta = ETIQUETA_AHORRO[ahorro.etiqueta];
  const u = singular(unidad);
  if (ahorro.monto > 0)
    return (
      <p className="text-base">
        <b className="text-exito">
          {si ? "Ahorrarías" : "Ahorras"} {soles(ahorro.monto)}
        </b>{" "}
        <span className="text-sm text-muted-foreground" title={etiqueta.ayuda}>
          · hoy pagas {soles(ahorro.precioReferencia)} por {u} ({etiqueta.texto})
        </span>
      </p>
    );
  if (ahorro.monto < 0)
    return (
      <p className="text-base font-semibold text-naranja-tinta">
        {si ? "Pagarías" : "Pagas"} {soles(-ahorro.monto)} más que hoy
      </p>
    );
  return <p className="text-base text-muted-foreground">Mismo precio que hoy</p>;
}

/** «¿Me conviene?» en palabras simples, antes de unirse. */
function Veredicto({ sim, unidad, fecha }: { sim: NonNullable<Compra["simulacion"]>; unidad: string; fecha: string | null }) {
  const tarde = fecha !== null && !sim.llegaATiempo;
  const monto = sim.ahorro.monto;
  const caro = monto < 0;
  const conviene = !tarde && !caro;
  const u = singular(unidad);
  const puntos: { ok: boolean; texto: string }[] = [];
  if (fecha) puntos.push({ ok: !tarde, texto: tarde ? `Llega después de tu fecha (${fechaConDia(fecha)})` : "Llega a tiempo para tu fecha" });
  if (caro) puntos.push({ ok: false, texto: `Hoy pagas ${soles(sim.ahorro.precioReferencia)} y aquí ${soles(sim.ahorro.precioCompra)} por ${u}` });
  return (
    <div className={cn("rounded-xl p-3.5", conviene ? "bg-exito-suave" : "bg-naranja-suave")}>
      <p className={cn("text-base font-bold", conviene ? "text-exito" : "text-naranja-tinta")}>{conviene ? "👍 Te conviene" : "✋ Revisa antes de unirte"}</p>
      <ul className={cn("mt-1.5 space-y-1 text-sm", puntos.length === 0 && "hidden")}>
        {puntos.map((p) => (
          <li key={p.texto} className="flex items-start gap-2">
            {p.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-exito" /> : <TriangleAlert className="mt-0.5 size-4 shrink-0 text-naranja-tinta" />}
            <span>{p.texto}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">Es un cálculo. El precio final lo confirma el proveedor y tú decides.</p>
    </div>
  );
}

const PASOS_ENTREGA: EntregaEstado[] = ["EN_PREPARACION", "EN_CAMINO", "ENTREGADA"];

function SeguimientoEntrega({ compra }: { compra: Compra }) {
  const estado = compra.entregaEstado ?? "EN_PREPARACION";
  const retrasada = estado === "RETRASADA";
  const indice = retrasada ? 1 : PASOS_ENTREGA.indexOf(estado);
  return (
    <div className="space-y-3">
      <ol className="grid grid-cols-3 gap-2">
        {PASOS_ENTREGA.map((p, i) => {
          const hecho = i <= indice;
          const esRetraso = retrasada && i === 1;
          return (
            <li key={p} className="text-center">
              <div
                className={cn(
                  "mx-auto flex size-9 items-center justify-center rounded-full border-2",
                  esRetraso
                    ? "border-destructive bg-destructive/10 text-destructive"
                    : hecho
                      ? "border-exito bg-exito text-white"
                      : "border-border text-muted-foreground",
                )}
              >
                {esRetraso ? (
                  <TriangleAlert className="size-4" />
                ) : i === 0 ? (
                  <PackageCheck className="size-4" />
                ) : i === 1 ? (
                  <Truck className="size-4" />
                ) : (
                  <CheckCircle2 className="size-4" />
                )}
              </div>
              <div className={cn("mt-1 text-xs font-semibold", hecho ? "text-foreground" : "text-muted-foreground", esRetraso && "text-destructive")}>
                {esRetraso ? "Retrasada" : TEXTO_ENTREGA[p]}
              </div>
            </li>
          );
        })}
      </ol>
      {retrasada && (
        <Alert variant="destructive">
          <TriangleAlert />
          <div>
            La entrega está retrasada.
            {compra.compensacion ? (
              <>
                {" "}
                Compromiso del proveedor: <b>{compra.compensacion}</b>.
              </>
            ) : (
              " El proveedor no registró una compensación."
            )}{" "}
            NEXORA registra el compromiso; la compensación la aplica el proveedor.
          </div>
        </Alert>
      )}
    </div>
  );
}

export default function CompraDetalle() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const [compra, setCompra] = useState<Compra | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [necesidadId, setNecesidadId] = useState<string>(params.get("pedido") ?? "");
  const [cantidad, setCantidad] = useState<string>("");
  const [ocupado, setOcupado] = useState(false);
  const [confirmarUnion, setConfirmarUnion] = useState(false);
  const [confirmarRetiro, setConfirmarRetiro] = useState(false);
  const [incidencia, setIncidencia] = useState(false);
  const [motivo, setMotivo] = useState("NO_LLEGO");
  const [descripcion, setDescripcion] = useState("");
  const navegar = useNavigate();
  const ver = params.get("ver");
  const { hash } = useLocation();
  const [oculta, setOculta] = useState(false);

  useEffect(() => {
    get<number[]>("/compras/ocultas")
      .then((ids) => setOculta(ids.includes(Number(id))))
      .catch(() => undefined);
  }, [id]);

  useEffect(() => {
    // El chat privado vive en Mensajes; aquí quedan las preguntas de la compra.
    if (ver === "mensajes") navegar(`/mensajes?compra=${id}`, { replace: true });
    else if (ver === "preguntas" || hash === "#mensajes") {
      window.setTimeout(() => document.getElementById("mensajes")?.scrollIntoView({ behavior: "smooth", block: "start" }), 600);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ver, hash, id]);

  // Solo cuenta la respuesta más reciente: una consulta lenta no pisa a otra más nueva ni a una acción del usuario.
  const secuencia = useRef(0);
  const cargar = async (cant?: string, nec?: string) => {
    const q = new URLSearchParams();
    if (cant && Number(cant) > 0) q.set("cantidad", cant);
    if (nec) q.set("necesidadId", nec);
    const turno = ++secuencia.current;
    try {
      const c = await get<Compra>(`/compras/${id}${q.toString() ? "?" + q : ""}`);
      if (turno === secuencia.current) {
        setCompra(c);
        setError(null);
      }
      return c;
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos cargar la compra.");
      return null;
    }
  };

  // Primera carga: si llegó con un pedido, se usa su cantidad.
  useEffect(() => {
    cargar(undefined, necesidadId || undefined).then((c) => {
      if (!c) return;
      const nec = c.necesidadesCompatibles.find((n) => String(n.id) === necesidadId) ?? c.necesidadesCompatibles[0];
      if (nec) {
        setNecesidadId(String(nec.id));
        setCantidad(String(nec.cantidad));
      } else if (c.simulacion) {
        setCantidad(String(c.simulacion.cantidad));
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // «Si te unes con…»: se recalcula al cambiar la cantidad o el pedido.
  useEffect(() => {
    if (!compra || compra.miParticipacion || !compra.puedeUnirse) return;
    const t = window.setTimeout(() => cargar(cantidad, necesidadId || undefined), 350);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cantidad, necesidadId]);

  // Actualización en vivo: cada 8 s con la pestaña visible, y al instante cuando llega una notificación.
  // Se vuelve a pedir con la cantidad y el pedido que la persona tiene en pantalla, sin tocar lo que escribe.
  const actual = useRef({ cantidad, necesidadId });
  actual.current = { cantidad, necesidadId };
  useEffect(() => {
    const refrescar = () => {
      if (document.visibilityState === "visible") cargar(actual.current.cantidad, actual.current.necesidadId || undefined);
    };
    const t = window.setInterval(refrescar, 8000);
    window.addEventListener(EVENTO_ACTUALIZAR, refrescar);
    return () => {
      window.clearInterval(t);
      window.removeEventListener(EVENTO_ACTUALIZAR, refrescar);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const accion = async (ruta: string, cuerpo: unknown, exito: string) => {
    setOcupado(true);
    try {
      const c = await post<Compra>(`/compras/${id}/${ruta}`, cuerpo);
      secuencia.current++;
      setCompra(c);
      toast.success(exito);
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo completar la acción.");
      return false;
    } finally {
      setOcupado(false);
    }
  };

  const unirse = async () => {
    const ok = await accion(
      "unirse",
      { cantidad: Number(cantidad), necesidadId: necesidadId ? Number(necesidadId) : null },
      "¡Te uniste a la compra en grupo!",
    );
    if (ok) setConfirmarUnion(false);
  };

  const retirarse = async () => {
    const ok = await accion("retirarse", {}, "Te retiraste. Tu pedido sigue guardado.");
    if (ok) setConfirmarRetiro(false);
  };

  const reportar = async () => {
    setOcupado(true);
    try {
      await post(`/compras/${id}/incidencias`, { motivo, descripcion });
      toast.success("Incidencia registrada. El proveedor y el administrador fueron avisados.");
      setIncidencia(false);
      setDescripcion("");
      await cargar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo registrar.");
    } finally {
      setOcupado(false);
    }
  };

  if (error && !compra) return <ErrorCarga mensaje={error} reintentar={() => cargar()} />;
  if (!compra) return <CargandoLista filas={3} />;

  const { producto, proveedor, resumen, estadoVisible } = compra;
  const mia = compra.miParticipacion;
  const sim = compra.simulacion;
  const unidad = producto.unidad;
  const clave = estadoVisible.clave;
  const pendiente = clave === "REUNIENDO" || clave === "ESPERANDO_PROVEEDOR";
  const requerida = mia?.fechaRequerida ?? compra.necesidadesCompatibles.find((n) => String(n.id) === necesidadId)?.fechaRequerida ?? null;
  const necesidadElegida = compra.necesidadesCompatibles.find((n) => String(n.id) === necesidadId);
  const llega = requerida ? compra.entregaHasta <= requerida : null;
  const nombreProveedor = proveedor.razonSocial.replace(/\s*\(.*\)$/, "");
  const iniciales = nombreProveedor
    .split(/\s+/)
    .map((x) => x[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();


  const ocultar = async () => {
    try {
      const r = await post<{ mensaje: string }>(`/compras/${id}/${oculta ? "mostrar" : "ocultar"}`);
      toast.success(r.mensaje);
      if (oculta) setOculta(false);
      else navegar("/compras");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo completar.");
    }
  };

  const pasos = [
    { clave: "REUNIENDO", titulo: "Reuniendo bodegas", texto: "Otros negocios se están sumando. Aún no hay precio final." },
    { clave: "ESPERANDO_PROVEEDOR", titulo: "Esperando al proveedor", texto: "Se alcanzó el mínimo; el proveedor confirma stock, precio y fecha." },
    { clave: "CONFIRMADA", titulo: "Confirmada", texto: "Precio y entrega comprometidos. El pago y la entrega se coordinan con el proveedor." },
  ];
  const indicePaso = pasos.findIndex((p) => p.clave === clave);

  const estado = estadoSimple(compra);
  const ahorro = mia?.ahorro ?? sim?.ahorro ?? null;
  const precioGrupo = compra.precioFinal ?? resumen.precioActual;
  const precioGrande = !mia && sim ? sim.precioConmigo : precioGrupo;
  const cantidadValida = Number(cantidad) > 0;
  const costoEntrega = compra.costoTransporte === null ? null : Number(compra.costoTransporte);
  const totalProducto = mia ? Math.round(mia.cantidad * precioGrupo * 100) / 100 : 0;

  // Barra: cada tramo ocupa el mismo ancho, igual que su escalón de precio.
  const cortes = compra.tramos.map((t, i) => (i === 0 ? 0 : t.desde));
  const pos = (v: number) => {
    const n = cortes.length;
    let i = n - 1;
    while (i > 0 && v < cortes[i]) i--;
    const desde = cortes[i];
    const largo = i < n - 1 ? cortes[i + 1] - desde : Math.max(cortes[n - 1] - cortes[n - 2], 1);
    return Math.min(1, (i + Math.min(1, Math.max(0, (v - desde) / largo))) / n);
  };
  const conmigo = !mia && sim && cantidadValida ? sim.totalConmigo : compra.total;
  const masBajo = compra.tramos.length > 1 && resumen.indiceTramo === compra.tramos.length - 1;
  const textoAvance = !resumen.alcanzaMinimo
    ? `Faltan ${resumen.faltaMinimo} para el mínimo`
    : pendiente && resumen.faltanSiguiente !== null && resumen.precioSiguiente !== null
      ? `Mínimo alcanzado · faltan ${resumen.faltanSiguiente} para bajar a ${soles(resumen.precioSiguiente)}`
      : masBajo
        ? "Precio más bajo alcanzado"
        : "Mínimo alcanzado";

  return (
    <div className="space-y-5">
      {/* 1 · Título, un estado y fechas */}
      <div>
        <Link to="/compras" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
          <ArrowLeft className="size-4" /> Compras en grupo
        </Link>
        <h1 className="mt-1 text-3xl font-extrabold">{producto.nombre}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <Badge variant={estado.variante}>{estado.texto}</Badge>
          {oculta && <Badge variant="muted">Marcada «No me interesa»</Badge>}
          <span className="text-sm text-muted-foreground">
            {producto.presentacion} · {producto.marca}
          </span>
        </div>
      </div>

      <Card className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-3.5">
        <span className="flex items-center gap-2 text-sm">
          <CalendarClock className="size-5 text-primary" />
          <span className="text-muted-foreground">{compra.fechaCierre < compra.hoy ? "Cerró" : "Puedes unirte hasta"}</span>
          <b className="text-base">{fechaConDia(compra.fechaCierre)}</b>
          {compra.fechaCierre >= compra.hoy && <span className="text-xs text-muted-foreground">({relativo(compra.fechaCierre, compra.hoy)})</span>}
        </span>
        <span className="flex items-center gap-2 rounded-xl bg-exito-suave px-3 py-1.5 text-exito">
          <Truck className="size-5" />
          <span className="text-sm font-semibold">Llega</span>
          <b className="text-lg">{rangoCorto(compra.entregaDesde, compra.entregaHasta)}</b>
        </span>
        {requerida && clave !== "NO_SE_CONCRETO" && (
          <span
            className={cn(
              "flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold",
              llega ? "bg-exito-suave text-exito" : "bg-destructive/10 text-destructive",
            )}
          >
            {llega ? <CheckCircle2 className="size-4" /> : <TriangleAlert className="size-4" />}
            Lo necesitas el {fechaCorta(requerida)} · {llega ? "llega a tiempo" : "llega tarde"}
          </span>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
        {/* 2 · Tarjeta principal: precio, ahorro y la acción que corresponde */}
        <Card className="min-w-0 p-5">
          <p className="text-sm font-semibold text-muted-foreground">
            {!mia && sim ? "Con tu pedido pagarías" : compra.precioFinal ? "Precio final del grupo" : "Precio del grupo"} por {singular(unidad)}
          </p>
          <p className="text-4xl font-extrabold text-primary">{soles(precioGrande)}</p>
          {ahorro && clave !== "NO_SE_CONCRETO" && (
            <div className="mt-1">
              <LineaAhorro ahorro={ahorro} unidad={unidad} si={!mia} />
            </div>
          )}

          <div className="mt-4 space-y-3 border-t pt-3">
            <p className="flex items-start gap-2 text-sm font-semibold">
              <Users className="mt-0.5 size-4 shrink-0 text-primary" />
              <span>
                {compra.negocios} {compra.negocios === 1 ? "bodega" : "bodegas"} · {compra.total} de {compra.minimo} {unidad}
              </span>
            </p>
            <div>
              <p className="mb-1.5 text-xs font-semibold text-muted-foreground">Precio por {singular(unidad)} según lo que junta el grupo</p>
              {/* Escalones y barra: cada columna es un tramo y su pedazo de barra */}
              <ol className="grid gap-1" style={{ gridTemplateColumns: `repeat(${compra.tramos.length}, minmax(0, 1fr))` }}>
                {compra.tramos.map((t, i) => {
                  const activo = i === resumen.indiceTramo;
                  return (
                    <li
                      key={t.desde}
                      aria-current={activo ? "step" : undefined}
                      className={cn("rounded-lg border px-1.5 py-1 text-center", activo ? "border-primary bg-secondary text-primary" : "text-muted-foreground")}
                    >
                      <span className="block text-xs font-semibold">{i === 0 ? "Sola" : `${t.desde}+`}</span>
                      <b className={cn("block text-sm", !activo && "text-foreground")}>{soles(t.precio)}</b>
                    </li>
                  );
                })}
              </ol>
              <div
                className="relative mt-1.5 h-2.5 overflow-hidden rounded-full bg-lila"
                role="progressbar"
                aria-label="Avance del grupo"
                aria-valuemin={0}
                aria-valuemax={compra.tramos[compra.tramos.length - 1].desde}
                aria-valuenow={compra.total}
              >
                {conmigo > compra.total && <div className="absolute inset-y-0 left-0 rounded-full bg-primary/35" style={{ width: `${pos(conmigo) * 100}%` }} />}
                <div className="absolute inset-y-0 left-0 rounded-full bg-primary" style={{ width: `${pos(compra.total) * 100}%` }} />
                {compra.tramos.slice(1).map((t, i) => (
                  <span key={t.desde} className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-card" style={{ left: `${((i + 1) / compra.tramos.length) * 100}%` }} />
                ))}
                <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-naranja-tinta" title={`Mínimo: ${compra.minimo}`} style={{ left: `${pos(compra.minimo) * 100}%` }} />
              </div>
              <p className="mt-1.5 text-sm font-semibold">
                {textoAvance}
                {conmigo > compra.total && <span className="font-normal text-muted-foreground"> · con tu pedido llegan a {conmigo}</span>}
              </p>
            </div>
            <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <EyeOff className="mt-0.5 size-3.5 shrink-0" />
              Nadie ve el nombre de tu bodega ni tu cantidad; el proveedor los ve solo si la compra se confirma.
            </p>
          </div>

          {mia?.debeAceptarPrecio ? (
            <div className="mt-4 space-y-3">
              <Alert variant="aviso">
                <TriangleAlert />
                <div>
                  El proveedor confirmó otro precio (te uniste con {soles(mia.precioEstimado)}).
                  {!mia.llegaATiempo && <b className="text-destructive"> Ya no llega a tiempo para tu fecha.</b>} Si te retiras, tu pedido queda guardado.
                </div>
              </Alert>
              <div className="flex flex-wrap gap-2">
                <Button size="lg" onClick={() => accion("aceptar-precio", {}, "Aceptaste el precio final.")} disabled={ocupado}>
                  Aceptar precio
                </Button>
                <Button size="lg" variant="outline" onClick={() => setConfirmarRetiro(true)} disabled={ocupado}>
                  Me retiro
                </Button>
              </div>
            </div>
          ) : !mia && compra.puedeUnirse ? (
            <Button className="mt-4 w-full sm:w-auto" size="lg" onClick={() => setConfirmarUnion(true)} disabled={!cantidadValida}>
              Unirme con {cantidadValida ? `${cantidad} ${unidad}` : "mi pedido"}
            </Button>
          ) : mia && clave === "CONFIRMADA" ? (
            mia.recibido ? (
              <Badge variant="exito" className="mt-4 w-fit whitespace-normal px-3 py-1.5 text-sm">
                <BadgeCheck /> Confirmaste que recibiste tu pedido
              </Badge>
            ) : (
              <>
                <Button
                  className="mt-4 w-full sm:w-auto"
                  size="lg"
                  onClick={() => accion("recibido", {}, "¡Gracias! Registramos que recibiste tu pedido.")}
                  disabled={ocupado || compra.entregaEstado === "EN_PREPARACION"}
                >
                  <PackageCheck /> Recibí mi pedido
                </Button>
                {compra.entregaEstado === "EN_PREPARACION" && <p className="mt-2 text-xs text-muted-foreground">Podrás marcarlo cuando el pedido esté en camino.</p>}
              </>
            )
          ) : null}
        </Card>

        {/* Columna de decisión */}
        <div className="min-w-0 space-y-4 lg:row-span-2">
          <Card className="p-4">
            <h2 className="mb-3 font-bold">¿Qué pasa ahora?</h2>
            {clave === "NO_SE_CONCRETO" ? (
              <Alert variant="lila">
                <XCircle />
                <div>La compra cerró sin alcanzar el mínimo o sin la confirmación del proveedor. Tu pedido sigue guardado para otra compra.</div>
              </Alert>
            ) : (
              <ol className="space-y-2.5">
                {pasos.map((p, i) => {
                  const actual = i === indicePaso;
                  const hecho = i < indicePaso;
                  return (
                    <li key={p.clave} className={cn("flex gap-3 rounded-xl p-2", actual && "bg-secondary")}>
                      <span
                        className={cn(
                          "flex size-6 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold",
                          actual ? "border-primary bg-primary text-primary-foreground" : hecho ? "border-exito bg-exito text-white" : "border-border text-muted-foreground",
                        )}
                      >
                        {hecho ? <CheckCircle2 className="size-3.5" /> : i + 1}
                      </span>
                      <div>
                        <p className={cn("text-sm font-semibold", actual ? "text-primary" : "text-muted-foreground")}>{p.titulo}</p>
                        {actual && <p className="text-xs text-muted-foreground">{p.texto}</p>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </Card>

          {mia ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <CheckCircle2 className="size-5 text-primary" /> Tu participación
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Cantidad</span>
                  <span className="font-semibold">
                    {mia.cantidad} {unidad}
                  </span>
                </div>
                <div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">{costoEntrega === null ? "Total estimado" : "Total a pagar"}</span>
                    <span className="text-lg font-extrabold">{soles(totalProducto + (costoEntrega ?? 0))}</span>
                  </div>
                  <p className="mt-0.5 text-right text-xs text-muted-foreground">
                    {costoEntrega === null
                      ? `${soles(totalProducto)} de producto · Entrega: por confirmar`
                      : costoEntrega === 0
                        ? `${soles(totalProducto)} de producto · entrega sin costo`
                        : `${soles(totalProducto)} de producto + ${soles(costoEntrega)} de entrega`}
                  </p>
                </div>
                {pendiente && !mia.debeAceptarPrecio && (
                  <Button variant="outline" className="w-full" onClick={() => setConfirmarRetiro(true)}>
                    <LogOut /> Retirarme de la compra
                  </Button>
                )}
                <p className="text-xs text-muted-foreground">El pago y la entrega se coordinan directamente con el proveedor, fuera de NEXORA.</p>
              </CardContent>
            </Card>
          ) : compra.puedeUnirse ? (
            <Card className="border-primary/40">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <CheckCircle2 className="size-5 text-primary" /> Qué puedes hacer
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {compra.necesidadesCompatibles.length > 0 && (
                  <div className="space-y-1.5">
                    <Label htmlFor="pedido">Con tu pedido</Label>
                    <NativeSelect
                      id="pedido"
                      value={necesidadId}
                      onChange={(e) => {
                        setNecesidadId(e.target.value);
                        const n = compra.necesidadesCompatibles.find((x) => String(x.id) === e.target.value);
                        if (n) setCantidad(String(n.cantidad));
                      }}
                    >
                      {compra.necesidadesCompatibles.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.cantidad} {unidad} · para el {fechaConDia(n.fechaRequerida)}
                        </option>
                      ))}
                      <option value="">Sin pedido (indico la cantidad)</option>
                    </NativeSelect>
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="cantidad">Cantidad ({unidad})</Label>
                  <Input id="cantidad" type="number" min={1} inputMode="numeric" value={cantidad} onChange={(e) => setCantidad(e.target.value)} />
                </div>
                {sim && cantidadValida && <Veredicto sim={sim} unidad={unidad} fecha={necesidadElegida?.fechaRequerida ?? null} />}
                <Button variant="outline" className="w-full" onClick={ocultar}>
                  {oculta ? "Volver a mostrar" : "No me interesa"}
                </Button>
                <p className="text-xs text-muted-foreground">Es voluntario: puedes retirarte hasta que el proveedor confirme.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              <Alert variant="lila">
                <CircleAlert />
                <div>{compra.motivoNoUnirse}</div>
              </Alert>
              {!mia && (
                <Button variant="ghost" className="w-full" onClick={ocultar}>
                  {oculta ? "Volver a mostrar" : "No me interesa"}
                </Button>
              )}
            </div>
          )}

          <Card className="p-4">
            <div className="flex gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-bold text-primary">{iniciales}</span>
              <div className="min-w-0 text-sm">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Te vende</p>
                <p className="font-bold">{nombreProveedor}</p>
                {proveedor.puntualidad !== null ? (
                  <p className="flex items-center gap-1 text-muted-foreground">
                    <Star className="size-3.5 shrink-0 fill-naranja text-naranja" /> Entregó a tiempo {proveedor.entregasATiempo} de {proveedor.entregasTotal} compras ·{" "}
                    {proveedor.puntualidad}%
                  </p>
                ) : (
                  <p className="text-muted-foreground">Aún no tiene entregas registradas.</p>
                )}
                <p className="flex items-center gap-1 text-muted-foreground">
                  <BadgeCheck className="size-3.5 shrink-0 text-primary" /> Proveedor aprobado por NEXORA
                </p>
              </div>
            </div>
            <div className="mt-3 grid gap-2">
              <Button variant="outline" onClick={() => navegar(`/mensajes?compra=${compra.id}`)}>
                <MessageCircle /> Escribir al proveedor (chat privado)
              </Button>
            </div>
          </Card>
        </div>

        <div className="min-w-0 space-y-4">
          {/* 3 · Seguimiento de la entrega (solo confirmadas) */}
          {clave === "CONFIRMADA" && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Truck className="size-5 text-primary" /> Seguimiento de la entrega
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <SeguimientoEntrega compra={compra} />
                {compra.compensacion && (
                  <p className="flex items-center gap-1 text-sm font-semibold text-exito">
                    <ShieldCheck className="size-4" /> Entrega garantizada por el proveedor: {compra.compensacion}
                  </p>
                )}
                {mia && (
                  <Button variant="outline" onClick={() => setIncidencia(true)}>
                    <CircleAlert /> Reportar un problema
                  </Button>
                )}
                {mia?.incidencias.length ? (
                  <div className="space-y-2">
                    <h3 className="text-sm font-bold">Tus incidencias</h3>
                    {mia.incidencias.map((i) => (
                      <div key={i.id} className="rounded-xl border p-3 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold">{MOTIVOS_INCIDENCIA[i.motivo] ?? i.motivo}</span>
                          <Badge variant={i.estado === "RESUELTA" ? "exito" : i.estado === "EN_REVISION" ? "aviso" : "info"}>
                            {ESTADO_INCIDENCIA[i.estado]}
                          </Badge>
                        </div>
                        <p className="text-muted-foreground">{i.descripcion}</p>
                        {i.respuesta && <p className="mt-1.5 rounded-lg bg-exito-suave px-3 py-2 text-exito">Respuesta del proveedor: {i.respuesta}</p>}
                        <p className="mt-1 text-xs text-muted-foreground">{haceTiempo(i.creadaEn)}</p>
                      </div>
                    ))}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          )}

          {/* Avisos del proveedor: solo si hay */}
          {compra.avisos.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Megaphone className="size-5 text-primary" /> Avisos del proveedor
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {compra.avisos.map((a, i) => (
                  <div key={i} className="rounded-xl bg-muted p-3 text-sm">
                    <p>{a.texto}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{haceTiempo(a.creadoEn)}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Preguntas: siempre a la vista */}
          <Card id="mensajes" className="scroll-mt-20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <HelpCircle className="size-5 text-primary" /> Preguntas de la compra
              </CardTitle>
            </CardHeader>
            <CardContent>
              <MensajesDeCompra compraId={compra.id} solo="preguntas" />
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Diálogos */}
      <Dialog open={confirmarUnion} onOpenChange={setConfirmarUnion}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              ¿Te unes con {cantidad} {unidad}?
            </DialogTitle>
            <DialogDescription>
              El precio estimado es {soles(sim?.precioConmigo ?? resumen.precioActual)} por {unidad.replace(/s$/, "")}. Cuando se alcance el mínimo, el
              proveedor confirmará el precio final: si no sube, se acepta solo; si sube, tú decides.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmarUnion(false)}>
              Volver
            </Button>
            <Button onClick={unirse} disabled={ocupado}>
              {ocupado && <Girando />} Sí, unirme
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmarRetiro} onOpenChange={setConfirmarRetiro}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>¿Te retiras de esta compra?</DialogTitle>
            <DialogDescription>
              Se recalculan la cantidad total, el tramo y el ahorro de las demás bodegas. Tu pedido queda guardado para otra compra.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmarRetiro(false)}>
              Volver
            </Button>
            <Button variant="destructive" onClick={retirarse} disabled={ocupado}>
              {ocupado && <Girando />} Sí, retirarme
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={incidencia} onOpenChange={setIncidencia}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reportar un problema</DialogTitle>
            <DialogDescription>Le avisamos al proveedor y al administrador. Te notificaremos cada cambio de estado.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="motivo">¿Qué pasó?</Label>
              <NativeSelect id="motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)}>
                {Object.entries(MOTIVOS_INCIDENCIA).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="desc">Cuéntanos brevemente</Label>
              <Textarea id="desc" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="Ej. Llegaron 4 paquetes en lugar de 6." />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIncidencia(false)}>
              Volver
            </Button>
            <Button onClick={reportar} disabled={ocupado || descripcion.trim().length < 5}>
              {ocupado && <Girando />} Enviar reporte
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
