import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ArrowRight, CalendarClock, CheckCircle2, CircleSlash, ClipboardList, Info, Pencil, PiggyBank, Plus, Trash2, TriangleAlert, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CargandoLista, Encabezado, ErrorCarga, Girando, Pildoras, Vacio } from "@/components/comun";
import { ImagenProducto, TEXTO_ENTREGA } from "@/components/compra";
import { useApi } from "@/lib/useApi";
import { del, post, put } from "@/lib/api";
import { fechaCorta, hoyLima, rangoCorto, soles } from "@/lib/formato";
import { cn } from "@/lib/utils";
import type { Compra, Necesidad } from "@/lib/tipos";

/** La situación de cada pedido en pocas palabras, con color e icono. La explicación larga queda en el tooltip y la acción, en el botón. */
const SITUACION: Record<string, { texto: (n: Necesidad) => string; ayuda: (n: Necesidad) => string; clase: string; Icono: typeof Info }> = {
  COMPRA: { texto: () => "Compra disponible", ayuda: () => "Hay una compra en grupo para ti.", clase: "bg-exito-suave text-exito", Icono: CheckCircle2 },
  UNIDO: {
    texto: (n) => (n.estado === "ATENDIDA" ? "Recibido" : "En compra en grupo"),
    ayuda: (n) => (n.estado === "ATENDIDA" ? "Pedido recibido." : "Ya estás en una compra en grupo."),
    clase: "bg-secondary text-primary",
    Icono: CheckCircle2,
  },
  TARDE: {
    texto: () => "Llega tarde",
    ayuda: () => "Hay una compra, pero llegaría después de tu fecha.",
    clase: "bg-destructive/10 text-destructive",
    Icono: TriangleAlert,
  },
  PROPONER: {
    texto: () => "Sin compra aún",
    ayuda: () => "Aún no hay compra en grupo: propón una y otras bodegas se suman.",
    clase: "bg-naranja-suave text-naranja-tinta",
    Icono: Info,
  },
  SIN_OFERTA: {
    texto: () => "Sin proveedor a tiempo",
    ayuda: () => "Por ahora ningún proveedor llega a tiempo a tu zona.",
    clase: "bg-muted text-muted-foreground",
    Icono: CircleSlash,
  },
  CANCELADA: { texto: () => "Pedido cancelado", ayuda: () => "Pedido cancelado.", clase: "bg-muted text-muted-foreground", Icono: CircleSlash },
};

export function SituacionPedido({ n }: { n: Necesidad }) {
  const s = SITUACION[n.coincidencia.tipo];
  // La regla de marca necesita el detalle del backend (qué marca pediste y cuál se ofrece).
  if (!s) return <p className="text-sm">{n.coincidencia.mensaje}</p>;
  return (
    <p title={s.ayuda(n)} className={`flex w-fit max-w-full items-center gap-2 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold ${s.clase}`}>
      <s.Icono className="size-4 shrink-0" /> <span className="truncate">{s.texto(n)}</span>
    </p>
  );
}

export function AccionCoincidencia({ n, alProponer }: { n: Necesidad; alProponer: (n: Necesidad) => void }) {
  const c = n.coincidencia;
  switch (c.tipo) {
    case "COMPRA":
      return (
        <Button asChild size="sm">
          <Link to={`/compras/${c.compraId}?pedido=${n.id}`}>
            Unirme <ArrowRight />
          </Link>
        </Button>
      );
    case "UNIDO":
      return c.compraId ? (
        <Button asChild size="sm" variant="outline">
          <Link to={`/compras/${c.compraId}`}>Ver mi compra</Link>
        </Button>
      ) : null;
    case "TARDE":
      return (
        <Button asChild size="sm" variant="outline">
          <Link to={`/compras/${c.compraId}?pedido=${n.id}`}>Ver</Link>
        </Button>
      );
    case "PROPONER":
      return (
        <Button size="sm" variant="naranja" onClick={() => alProponer(n)}>
          <Plus /> Proponer
        </Button>
      );
    default:
      return null;
  }
}

// ---------- Mis pedidos: cada pedido con un solo estado, su fecha y una acción ----------

const PASOS = ["Pedido", "En grupo", "Confirmado", "Recibido"];

/** En qué paso va el pedido (0 a 3), usando la compra en la que participa si existe. */
function pasoDe(n: Necesidad, c: Compra | undefined): number {
  if (n.estado === "ATENDIDA" || c?.miParticipacion?.recibido) return 3;
  if (c?.estadoVisible.clave === "CONFIRMADA") return 2;
  if (n.estado === "EN_COMPRA") return 1;
  return 0;
}

/** Una frase con lo que pasa ahora en la compra del pedido. */
function estadoCompra(c: Compra): { texto: string; clase: string } {
  const p = c.miParticipacion;
  if (p?.debeAceptarPrecio) return { texto: "El proveedor confirmó otro precio: decide si continúas", clase: "bg-naranja-suave text-naranja-tinta" };
  if (c.estadoVisible.clave === "NO_SE_CONCRETO")
    return { texto: "La compra no se concretó; tu pedido sigue guardado", clase: "bg-muted text-muted-foreground" };
  if (c.estadoVisible.clave === "REUNIENDO")
    return { texto: `Reuniendo bodegas · faltan ${Math.max(c.minimo - c.total, 0)} ${c.producto.unidad} para el mínimo`, clase: "bg-secondary text-primary" };
  if (c.estadoVisible.clave === "ESPERANDO_PROVEEDOR") return { texto: "El proveedor está confirmando precio y fecha", clase: "bg-secondary text-primary" };
  if (c.entregaEstado === "RETRASADA") return { texto: "La entrega está retrasada", clase: "bg-destructive/10 text-destructive" };
  if (c.entregaEstado === "ENTREGADA" && !p?.recibido)
    return { texto: "El proveedor la entregó: confirma que la recibiste", clase: "bg-naranja-suave text-naranja-tinta" };
  if (p?.recibido) return { texto: "Recibiste tu pedido", clase: "bg-exito-suave text-exito" };
  return { texto: `Confirmada · ${c.entregaEstado ? TEXTO_ENTREGA[c.entregaEstado].toLowerCase() : "en preparación"}`, clase: "bg-exito-suave text-exito" };
}

function Pasos({ paso }: { paso: number }) {
  return (
    <ol className="flex items-center gap-1" aria-label={`Paso ${paso + 1} de 4: ${PASOS[paso]}`}>
      {PASOS.map((t, i) => (
        <li key={t} className="flex flex-1 flex-col gap-1">
          <span className={cn("h-1.5 rounded-full", i <= paso ? (paso === 3 ? "bg-exito" : "bg-primary") : "bg-lila")} />
          <span className={cn("text-[11px] font-semibold", i === paso ? "text-foreground" : "text-muted-foreground")}>{t}</span>
        </li>
      ))}
    </ol>
  );
}

/** La fecha que importa, grande y aparte: cuándo llega (si ya hay compra) o para cuándo lo necesitas. */
function FechaGrande({ n, c }: { n: Necesidad; c: Compra | undefined }) {
  const conCompra = c && c.estadoVisible.clave !== "NO_SE_CONCRETO" && n.estado !== "ACTIVA";
  const llegaTarde = conCompra && c.miParticipacion && !c.miParticipacion.llegaATiempo;
  return (
    <div
      className={cn(
        "flex w-full shrink-0 flex-row items-center justify-between gap-2 rounded-2xl px-4 py-3 sm:w-40 sm:flex-col sm:items-start sm:justify-center",
        conCompra ? (llegaTarde ? "bg-destructive/10 text-destructive" : "bg-exito-suave text-exito") : "bg-secondary text-primary",
      )}
    >
      <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide">
        {conCompra ? <Truck className="size-4" /> : <CalendarClock className="size-4" />}
        {conCompra ? (c.entregaEstado === "ENTREGADA" ? "Entregado" : "Llega") : "Lo necesitas"}
      </span>
      <span className="text-xl font-extrabold leading-tight">{conCompra ? rangoCorto(c.entregaDesde, c.entregaHasta) : fechaCorta(n.fechaRequerida)}</span>
      {conCompra && <span className="text-xs font-semibold">{llegaTarde ? "después de tu fecha" : `lo necesitas el ${fechaCorta(n.fechaRequerida)}`}</span>}
    </div>
  );
}

type Filtro = "EN_CURSO" | "RECIBIDOS" | "TODOS";
const FILTROS: { valor: Filtro; texto: string; cumple: (n: Necesidad) => boolean }[] = [
  { valor: "EN_CURSO", texto: "En curso", cumple: (n) => n.estado === "ACTIVA" || n.estado === "EN_COMPRA" },
  { valor: "RECIBIDOS", texto: "Recibidos", cumple: (n) => n.estado === "ATENDIDA" },
  { valor: "TODOS", texto: "Todos", cumple: () => true },
];

export default function Pedidos() {
  const { datos, error, cargando, recargar } = useApi<Necesidad[]>("/necesidades", { cada: 8000 });
  const { datos: participaciones } = useApi<Compra[]>("/participaciones", { cada: 8000 });
  const navegar = useNavigate();
  const [editando, setEditando] = useState<Necesidad | null>(null);
  const [form, setForm] = useState({
    cantidad: "",
    fechaRequerida: "",
    precioActual: "",
  });
  const [guardando, setGuardando] = useState(false);
  const [borrando, setBorrando] = useState<Necesidad | null>(null);
  const [filtro, setFiltro] = useState<Filtro>("EN_CURSO");

  // La compra de cada pedido: la participación que lo usa o, si no, la compra que indica la coincidencia.
  const compraDe = useMemo(() => {
    const mapa = new Map<number, Compra>();
    for (const c of participaciones ?? []) if (c.miParticipacion?.necesidadId) mapa.set(c.miParticipacion.necesidadId, c);
    return (n: Necesidad) => mapa.get(n.id) ?? (participaciones ?? []).find((c) => c.id === n.coincidencia.compraId && n.estado !== "ACTIVA");
  }, [participaciones]);
  const lista = (datos ?? []).filter(FILTROS.find((f) => f.valor === filtro)!.cumple);
  const ahorro = (participaciones ?? [])
    .filter((c) => c.estadoVisible.clave !== "NO_SE_CONCRETO")
    .reduce((t, c) => t + Math.max(c.miParticipacion?.ahorro.monto ?? 0, 0), 0);

  const proponer = async (n: Necesidad) => {
    try {
      const c = await post<Compra>(`/necesidades/${n.id}/proponer`);
      toast.success("Propusiste una compra en grupo. Únete con tu pedido.");
      navegar(`/compras/${c.id}?pedido=${n.id}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo proponer.");
    }
  };

  const abrirEdicion = (n: Necesidad) => {
    setEditando(n);
    setForm({
      cantidad: String(n.cantidad),
      fechaRequerida: n.fechaRequerida,
      precioActual: n.precioActual ? String(n.precioActual) : "",
    });
  };

  const guardar = async () => {
    if (!editando) return;
    setGuardando(true);
    try {
      await put(`/necesidades/${editando.id}`, {
        cantidad: Number(form.cantidad),
        fechaRequerida: form.fechaRequerida,
        precioActual: form.precioActual ? Number(form.precioActual) : null,
        marcaPreferida: editando.marcaPreferida,
        aceptaEquivalente: editando.aceptaEquivalente,
      });
      toast.success("Pedido actualizado.");
      setEditando(null);
      recargar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setGuardando(false);
    }
  };

  const cancelar = async () => {
    if (!borrando) return;
    try {
      await del(`/necesidades/${borrando.id}`);
      toast.success("Pedido cancelado.");
      setBorrando(null);
      recargar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo cancelar.");
    }
  };

  return (
    <div>
      <Encabezado
        titulo="Mis pedidos"
        etiqueta="Tus necesidades"
        imagen="/img/cabeceras/necesidades.webp"
        descripcion={
          <>
            <p>Todo lo que pediste y en qué va cada pedido.</p>
            {ahorro > 0 && (
              <p className="mt-1 text-sm font-semibold text-exito">
                <PiggyBank className="mr-1 inline size-4" /> Ahorro estimado en tus compras en grupo: {soles(ahorro)}
              </p>
            )}
          </>
        }
        accion={
          <Button asChild className="sm:hidden">
            <Link to="/pedidos/nuevo">
              <Plus /> Hacer un pedido
            </Link>
          </Button>
        }
      />
      {error && <ErrorCarga mensaje={error} reintentar={recargar} />}
      {cargando && !datos && <CargandoLista />}
      {datos?.length === 0 && (
        <Vacio
          icono={<ClipboardList />}
          titulo="Aún no haces pedidos"
          texto="Escribe lo que necesitas, por ejemplo «12 botellas de aceite y una caja de leche». Te avisamos si hay una compra en grupo."
          accion={
            <Button asChild>
              <Link to="/pedidos/nuevo">Hacer mi primer pedido</Link>
            </Button>
          }
        />
      )}
      {datos && datos.length > 0 && (
        <div className="space-y-4">
          <Pildoras
            etiqueta="Filtrar pedidos"
            valor={filtro}
            onCambio={setFiltro}
            opciones={FILTROS.map((f) => ({ valor: f.valor, texto: f.texto, cuenta: datos.filter(f.cumple).length }))}
          />
          {lista.length === 0 && (
            <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
              {filtro === "EN_CURSO" ? "No tienes pedidos en curso. ¿Necesitas algo?" : "No hay pedidos en esta vista."}
            </p>
          )}
          <div className="space-y-3">
            {lista.map((n) => {
              const c = compraDe(n);
              const paso = pasoDe(n, c);
              const conCompra = c && n.estado !== "ACTIVA";
              const estado = conCompra ? estadoCompra(c) : null;
              return (
                <Card key={n.id} className={cn("p-4 sm:p-5", n.estado === "CANCELADA" && "opacity-60")}>
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-stretch">
                    <div className="flex min-w-0 flex-1 gap-3">
                      <ImagenProducto nombre={n.producto.nombre} imagen={n.producto.imagen} className="size-16" />
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="text-lg font-bold leading-tight">{n.producto.nombre}</h3>
                            <p className="text-sm text-muted-foreground">
                              {n.cantidad} {n.producto.unidad}
                              {n.estado === "CANCELADA" && " · cancelado"}
                            </p>
                          </div>
                          {n.estado === "ACTIVA" && (
                            <div className="flex shrink-0 gap-0.5">
                              <Button variant="ghost" size="icon" aria-label="Editar pedido" onClick={() => abrirEdicion(n)}>
                                <Pencil />
                              </Button>
                              <Button variant="ghost" size="icon" aria-label="Cancelar pedido" onClick={() => setBorrando(n)}>
                                <Trash2 />
                              </Button>
                            </div>
                          )}
                        </div>
                        {n.estado !== "CANCELADA" && <Pasos paso={paso} />}
                      </div>
                    </div>
                    {n.estado !== "CANCELADA" && <FechaGrande n={n} c={c} />}
                  </div>
                  {n.estado !== "CANCELADA" && (
                    <div className="mt-3 flex flex-col gap-2 border-t pt-3 sm:flex-row sm:items-center sm:justify-between">
                      {estado ? (
                        <p className={cn("flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold", estado.clase)}>
                          <Info className="size-4 shrink-0" /> {estado.texto}
                        </p>
                      ) : (
                        <SituacionPedido n={n} />
                      )}
                      {conCompra ? (
                        <Button
                          asChild
                          size="sm"
                          variant={
                            c.miParticipacion?.debeAceptarPrecio || (c.entregaEstado === "ENTREGADA" && !c.miParticipacion?.recibido) ? "default" : "outline"
                          }
                        >
                          <Link to={`/compras/${c.id}`}>
                            {c.miParticipacion?.debeAceptarPrecio
                              ? "Revisar el precio"
                              : c.entregaEstado === "ENTREGADA" && !c.miParticipacion?.recibido
                                ? "Confirmar que recibí"
                                : "Ver mi compra"}{" "}
                            <ArrowRight />
                          </Link>
                        </Button>
                      ) : (
                        <AccionCoincidencia n={n} alProponer={proponer} />
                      )}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </div>
      )}

      <Dialog open={!!editando} onOpenChange={(o) => !o && setEditando(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar pedido de {editando?.producto.nombre.toLowerCase()}</DialogTitle>
            <DialogDescription>Si cambias la fecha, volvemos a buscar una compra que llegue a tiempo.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="ed-cant">Cantidad ({editando?.producto.unidad})</Label>
              <Input id="ed-cant" type="number" min={1} value={form.cantidad} onChange={(e) => setForm({ ...form, cantidad: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ed-fecha">Lo necesitas para</Label>
              <Input
                id="ed-fecha"
                type="date"
                min={hoyLima()}
                value={form.fechaRequerida}
                onChange={(e) => setForm({ ...form, fechaRequerida: e.target.value })}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="ed-precio">¿Cuánto pagas hoy por cada uno? (opcional)</Label>
              <Input
                id="ed-precio"
                type="number"
                step="0.01"
                min={0}
                placeholder="Ej. 7.90"
                value={form.precioActual}
                onChange={(e) => setForm({ ...form, precioActual: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditando(null)}>
              Volver
            </Button>
            <Button onClick={guardar} disabled={guardando || !form.cantidad || Number(form.cantidad) <= 0}>
              {guardando && <Girando />} Guardar cambios
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!borrando} onOpenChange={(o) => !o && setBorrando(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>¿Cancelar este pedido?</DialogTitle>
            <DialogDescription>
              Dejarás de recibir avisos de compras de {borrando?.producto.nombre.toLowerCase()}. Puedes registrarlo de nuevo cuando quieras.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBorrando(null)}>
              No, mantenerlo
            </Button>
            <Button variant="destructive" onClick={cancelar}>
              Sí, cancelar pedido
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
