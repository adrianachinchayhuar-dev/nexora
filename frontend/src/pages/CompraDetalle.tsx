import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  ArrowLeft,
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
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

/** Sección plegada: se abre al tocar. */
function Plegable({
  id,
  icono,
  titulo,
  abierta,
  onCambio,
  children,
}: {
  id?: string;
  icono: ReactNode;
  titulo: string;
  abierta?: boolean;
  onCambio?: (v: boolean) => void;
  children: ReactNode;
}) {
  const [propia, setPropia] = useState(false);
  const open = abierta ?? propia;
  return (
    <details
      id={id}
      open={open}
      onToggle={(e) => (onCambio ?? setPropia)(e.currentTarget.open)}
      className="group scroll-mt-20 rounded-2xl border bg-card"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 p-4 font-bold">
        <span className="flex items-center gap-2 text-primary">
          {icono}
          <span className="text-foreground">{titulo}</span>
        </span>
        <ChevronDown className="size-5 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t p-4">{children}</div>
    </details>
  );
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
  const [preguntasAbiertas, setPreguntasAbiertas] = useState(params.get("ver") === "preguntas" || hash === "#mensajes");

  useEffect(() => {
    get<number[]>("/compras/ocultas")
      .then((ids) => setOculta(ids.includes(Number(id))))
      .catch(() => undefined);
  }, [id]);

  useEffect(() => {
    // El chat privado vive en Mensajes; aquí quedan las preguntas de la compra.
    if (ver === "mensajes") navegar(`/mensajes?compra=${id}`, { replace: true });
    else if (ver === "preguntas" || hash === "#mensajes") {
      setPreguntasAbiertas(true);
      window.setTimeout(() => document.getElementById("mensajes")?.scrollIntoView({ behavior: "smooth", block: "start" }), 600);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ver, hash, id]);

  const cargar = async (cant?: string, nec?: string) => {
    const q = new URLSearchParams();
    if (cant && Number(cant) > 0) q.set("cantidad", cant);
    if (nec) q.set("necesidadId", nec);
    try {
      const c = await get<Compra>(`/compras/${id}${q.toString() ? "?" + q : ""}`);
      setCompra(c);
      setError(null);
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

  const accion = async (ruta: string, cuerpo: unknown, exito: string) => {
    setOcupado(true);
    try {
      const c = await post<Compra>(`/compras/${id}/${ruta}`, cuerpo);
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
  const tope = Math.max(compra.minimo * 2, compra.total, compra.tramos[compra.tramos.length - 1]?.desde ?? compra.minimo);
  const pct = (n: number) => `${Math.min(100, (n / tope) * 100)}%`;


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
    { clave: "REUNIENDO", titulo: "Reuniendo negocios", texto: "Otros negocios se están sumando. Aún no hay precio final." },
    { clave: "ESPERANDO_PROVEEDOR", titulo: "Esperando precio del proveedor", texto: "Se alcanzó el mínimo; el proveedor confirma stock, precio y fecha." },
    { clave: "CONFIRMADA", titulo: "Confirmada", texto: "Precio y entrega comprometidos. El pago y la entrega se coordinan con el proveedor." },
  ];
  const indicePaso = pasos.findIndex((p) => p.clave === clave);

  const estado = estadoSimple(compra);
  const ahorro = mia?.ahorro ?? sim?.ahorro ?? null;
  const precioGrupo = compra.precioFinal ?? resumen.precioActual;
  const precioGrande = !mia && sim ? sim.precioConmigo : precioGrupo;
  const cantidadValida = Number(cantidad) > 0;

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
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Total estimado</span>
                  <span className="font-semibold">{soles(mia.cantidad * precioGrupo)}</span>
                </div>
                {compra.costoTransporte !== null && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Costo de entrega</span>
                    <span className="font-semibold">{Number(compra.costoTransporte) === 0 ? "Sin costo" : soles(compra.costoTransporte)}</span>
                  </div>
                )}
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

          {/* 4 · Todo lo demás, plegado */}
          <div className="space-y-3">
            <Plegable icono={<Users className="size-5" />} titulo="Precios por cantidad">
              <div>
                <p className="text-sm text-muted-foreground">
                  <b className="text-foreground">{compra.total}</b> {unidad} reunidas · se vende por {producto.unidadVenta}
                </p>
                <div className="relative mt-7 h-3 rounded-full bg-lila">
                  <div className="h-3 rounded-full bg-gradient-to-r from-primary to-naranja" style={{ width: pct(compra.total) }} />
                  <div className="absolute -top-5 -translate-x-1/2 text-[10px] font-bold text-naranja-tinta" style={{ left: pct(compra.minimo) }}>
                    Mínimo {compra.minimo}
                  </div>
                  <div className="absolute -top-1 h-5 w-0.5 bg-naranja-tinta" style={{ left: pct(compra.minimo) }} />
                  {compra.tramos
                    .slice(1)
                    .map((t) =>
                      t.desde !== compra.minimo ? (
                        <div key={t.desde} className="absolute -top-1 h-5 w-px bg-muted-foreground/50" style={{ left: pct(t.desde) }} />
                      ) : null,
                    )}
                </div>
                <div className="relative mt-1 h-4 text-[10px] text-muted-foreground">
                  {compra.tramos.slice(1).map((t) => (
                    <span key={t.desde} className="absolute -translate-x-1/2" style={{ left: pct(t.desde) }}>
                      {t.desde}
                    </span>
                  ))}
                </div>
                {resumen.faltanSiguiente !== null && resumen.precioSiguiente !== null && pendiente && (
                  <p className="mt-2 text-sm font-semibold">
                    Faltan <span className="text-primary">{resumen.faltanSiguiente}</span> para bajar a{" "}
                    <span className="text-primary">{soles(resumen.precioSiguiente)}</span>
                  </p>
                )}
                {sim && !mia && cantidadValida && (
                  <p className="mt-2 rounded-xl bg-naranja-suave px-3 py-2 text-sm text-naranja-tinta">
                    Con tu pedido de {sim.cantidad} llegan a {sim.totalConmigo} y el precio sería <b>{soles(sim.precioConmigo)}</b>.
                  </p>
                )}
                <ul className="mt-3 space-y-1">
                  {compra.tramos.map((t, i) => (
                    <li
                      key={t.desde}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm",
                        i === resumen.indiceTramo ? "border-2 border-primary bg-secondary/50 font-semibold" : "text-muted-foreground",
                      )}
                    >
                      <span>{t.hasta === null ? `desde ${t.desde} ${unidad}` : `de ${t.desde} a ${t.hasta} ${unidad}`}</span>
                      <span className="flex items-center gap-2">
                        <b className="text-foreground">{soles(t.precio)}</b>
                        {i === resumen.indiceTramo && <Badge variant="secondary">Precio actual</Badge>}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-muted-foreground">
                  Mínimo para comprar en grupo: {compra.minimo}
                  {resumen.faltaMinimo > 0 ? ` · faltan ${resumen.faltaMinimo}.` : " · alcanzado."}
                </p>
              </div>
            </Plegable>

            <Plegable icono={<Users className="size-5" />} titulo="Bodegas unidas">
              <div className="flex items-center gap-4">
                <p className="text-3xl font-extrabold">
                  {compra.negocios} <span className="text-sm font-normal text-muted-foreground">{compra.negocios === 1 ? "bodega" : "bodegas"}</span>
                </p>
                <div className="flex flex-1 gap-1">
                  {Array.from({ length: Math.min(compra.negocios, 12) }).map((_, i) => (
                    <span key={i} className="h-2 flex-1 rounded-full bg-primary" />
                  ))}
                </div>
              </div>
              {compra.negocios === 0 && pendiente && <p className="mt-1 text-sm font-semibold text-primary">Aún no se une nadie: ¡puedes ser la primera bodega!</p>}
              <p className="mt-2 flex items-start gap-2 text-xs text-muted-foreground">
                <EyeOff className="mt-0.5 size-4 shrink-0" />
                Nadie ve el nombre de tu bodega ni tu cantidad; el proveedor los verá solo si la compra se confirma.
              </p>
            </Plegable>

            <Plegable icono={<Users className="size-5" />} titulo="¿Qué pasa ahora?">
              {clave === "NO_SE_CONCRETO" ? (
                <Alert variant="lila">
                  <XCircle />
                  <div>La compra cerró sin alcanzar el mínimo o sin la confirmación del proveedor. Tu pedido sigue guardado para otra compra.</div>
                </Alert>
              ) : (
                <ol className="space-y-3">
                  {pasos.map((p, i) => {
                    const actual = i === indicePaso;
                    const hecho = i < indicePaso;
                    return (
                      <li key={p.clave} className="flex gap-3">
                        <span
                          className={cn(
                            "flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-xs",
                            actual
                              ? "border-primary bg-primary text-primary-foreground"
                              : hecho
                                ? "border-exito bg-exito text-white"
                                : "border-border text-muted-foreground",
                          )}
                        >
                          {hecho ? <CheckCircle2 className="size-4" /> : i + 1}
                        </span>
                        <div>
                          <p className={cn("text-sm font-semibold", actual && "text-primary")}>{p.titulo}</p>
                          {actual && <p className="text-xs text-muted-foreground">{p.texto}</p>}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </Plegable>

            <Plegable id="mensajes" icono={<HelpCircle className="size-5" />} titulo="Preguntas de la compra" abierta={preguntasAbiertas} onCambio={setPreguntasAbiertas}>
              <MensajesDeCompra compraId={compra.id} solo="preguntas" />
            </Plegable>

            {compra.avisos.length > 0 && (
              <Plegable icono={<Megaphone className="size-5" />} titulo="Avisos del proveedor">
                <div className="space-y-2">
                  {compra.avisos.map((a, i) => (
                    <div key={i} className="rounded-xl bg-muted p-3 text-sm">
                      <p>{a.texto}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{haceTiempo(a.creadoEn)}</p>
                    </div>
                  ))}
                </div>
              </Plegable>
            )}
          </div>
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
