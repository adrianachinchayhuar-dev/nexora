import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { HelpCircle, MessageCircle, Search, Truck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { CargandoLista, Encabezado, ErrorCarga, Pildoras, Vacio } from "@/components/comun";
import { ImagenProducto, TEXTO_ENTREGA, estadoSimple } from "@/components/compra";
import { MensajesDeCompra, useConsultaPeriodica } from "@/components/mensajes";
import { useApi } from "@/lib/useApi";
import { haceTiempo, rangoCorto } from "@/lib/formato";
import type { Bandeja, Compra } from "@/lib/tipos";
import { cn } from "@/lib/utils";

type Filtro = "TODAS" | "SIN_LEER";

export default function Mensajes() {
  const { datos, error, cargando, recargar } = useApi<Bandeja>("/mensajes");
  const [params, setParams] = useSearchParams();
  const [filtro, setFiltro] = useState<Filtro>("TODAS");
  const [busqueda, setBusqueda] = useState("");
  useConsultaPeriodica(recargar, 8000);
  const navegar = useNavigate();

  const lista = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return (datos?.conversaciones ?? [])
      .filter((c) => filtro === "TODAS" || c.sinLeer > 0)
      .filter((c) => !q || c.producto.toLowerCase().includes(q) || c.contraparte.toLowerCase().includes(q));
  }, [datos, filtro, busqueda]);

  const elegida = params.get("compra") ?? (lista[0] ? String(lista[0].compraId) : null);
  const actual = datos?.conversaciones.find((c) => String(c.compraId) === elegida);
  const { datos: compra } = useApi<Compra>(elegida ? `/compras/${elegida}` : null);
  useEffect(() => {
    if (elegida) recargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elegida]);

  return (
    <div>
      <Encabezado
        titulo="Mensajes"
        etiqueta="Conversaciones"
        imagen="/img/cabeceras/seguimiento.webp"
        descripcion="Tus chats privados con los proveedores. Las preguntas de cada compra están dentro de la compra en grupo."
      />
      {error && <ErrorCarga mensaje={error} reintentar={recargar} />}
      {cargando && !datos && <CargandoLista />}
      {datos && datos.conversaciones.length === 0 && !elegida && (
        <Vacio
          icono={<MessageCircle />}
          titulo="Aún no tienes conversaciones"
          texto="Así empiezas: abre una compra en grupo y toca «Escribir al proveedor». Tu chat aparecerá aquí."
          accion={
            <Button asChild>
              <Link to="/compras">Ver compras en grupo</Link>
            </Button>
          }
        />
      )}
      {datos && (datos.conversaciones.length > 0 || elegida) && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
          <Card className="h-fit p-4 lg:max-h-[calc(100dvh-9rem)] lg:overflow-y-auto">
            <div className="relative mb-3">
              <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar proveedor o producto…"
                className="rounded-full pl-10"
                aria-label="Buscar conversaciones"
              />
            </div>
            <Pildoras
              etiqueta="Filtrar conversaciones"
              valor={filtro}
              onCambio={setFiltro}
              opciones={[
                { valor: "TODAS", texto: "Todas", cuenta: datos.conversaciones.length },
                { valor: "SIN_LEER", texto: "Sin leer", cuenta: datos.conversaciones.filter((c) => c.sinLeer > 0).length },
              ]}
            />
            <ul className="mt-3 space-y-1">
              {lista.map((c) => {
                const activa = String(c.compraId) === elegida;
                return (
                  <li key={c.compraId}>
                    <button
                      onClick={() => setParams({ compra: String(c.compraId) })}
                      className={cn("flex w-full items-start gap-3 rounded-xl p-2.5 text-left transition-colors", activa ? "bg-secondary" : "hover:bg-muted")}
                    >
                      <ImagenProducto nombre={c.producto} imagen={c.imagen} className="size-12 bg-secondary" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold leading-tight">{c.contraparte.replace(/\s*\(.*\)$/, "")}</span>
                          <span className="shrink-0 text-[11px] text-muted-foreground">{haceTiempo(c.fecha)}</span>
                        </div>
                        <p className="text-xs text-muted-foreground">{c.producto}</p>
                        <p className={cn("truncate text-sm", c.sinLeer ? "font-semibold" : "text-muted-foreground")}>{c.ultimo}</p>
                      </div>
                      {c.sinLeer > 0 && <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-naranja" aria-label="Mensajes sin leer" />}
                    </button>
                  </li>
                );
              })}
              {lista.length === 0 && <li className="py-4 text-center text-sm text-muted-foreground">No hay conversaciones en esta vista.</li>}
            </ul>
          </Card>
          {elegida && (
            <Card className="flex h-[calc(100dvh-13rem)] min-h-[440px] flex-col overflow-hidden lg:h-[calc(100dvh-9rem)]">
              {/* Contexto de la compra */}
              <div className="flex shrink-0 flex-wrap items-center gap-3 border-b bg-secondary/40 px-4 py-3">
                <ImagenProducto
                  nombre={actual?.producto ?? compra?.producto.nombre ?? "Producto"}
                  imagen={actual?.imagen ?? compra?.producto.imagen ?? null}
                  className="size-12 self-start bg-card"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-bold leading-tight">{(actual?.contraparte ?? compra?.proveedor.razonSocial ?? "Chat con el proveedor").replace(/\s*\(.*\)$/, "")}</p>
                  <p className="text-sm text-muted-foreground">{actual?.producto ?? compra?.producto.nombre}</p>
                  {compra && (
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <Badge variant={estadoSimple(compra).variante}>
                        {estadoSimple(compra).texto}
                        {compra.estadoVisible.clave === "CONFIRMADA" && compra.entregaEstado && ` · ${TEXTO_ENTREGA[compra.entregaEstado].toLowerCase()}`}
                      </Badge>
                      {compra.estadoVisible.clave !== "NO_SE_CONCRETO" && (
                        <span className="flex items-center gap-1 whitespace-nowrap text-sm font-semibold text-exito">
                          <Truck className="size-4 shrink-0" /> Llega {rangoCorto(compra.entregaDesde, compra.entregaHasta)}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex w-full shrink-0 flex-wrap items-center gap-3 sm:w-auto">
                  <Button size="sm" onClick={() => navegar(`/compras/${elegida}`)}>
                    Ver compra
                  </Button>
                  <Link to={`/compras/${elegida}#mensajes`} className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
                    <HelpCircle className="size-4" /> Preguntas
                  </Link>
                </div>
              </div>
              <div className="min-h-0 flex-1 p-4">
                <MensajesDeCompra key={elegida} compraId={elegida} solo="chat" />
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
