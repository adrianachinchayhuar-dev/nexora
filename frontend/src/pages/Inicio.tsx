import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CalendarClock, ClipboardList, PiggyBank, Sparkles, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { CargandoLista, ErrorCarga, Vacio } from "@/components/comun";
import { ImagenProducto, TarjetaCompra } from "@/components/compra";
import { SituacionPedido } from "@/pages/Pedidos";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/useApi";
import { fechaConDia, fechaCorta, relativo, soles } from "@/lib/formato";
import type { Compra, Inicio as TInicio, Necesidad } from "@/lib/tipos";

const EJEMPLOS = ["12 aceites y 8 detergentes", "6 paquetes de vasos", "20 kilos de arroz"];

/** El pedido, lo primero y más grande: se escribe como se diría. */
function QueNecesitas({ nombre, ahorro }: { nombre: string; ahorro: number }) {
  const navegar = useNavigate();
  const [texto, setTexto] = useState("");
  const enviar = (e?: FormEvent, valor?: string) => {
    e?.preventDefault();
    const t = (valor ?? texto).trim();
    navegar(t ? `/pedidos/nuevo?texto=${encodeURIComponent(t)}` : "/pedidos/nuevo");
  };
  return (
    <section className="relative overflow-hidden rounded-3xl border bg-gradient-to-r from-secondary via-secondary/80 to-muted">
      <img
        src="/img/inicio.webp"
        alt=""
        className="absolute inset-y-0 right-0 hidden h-full w-[40%] object-cover lg:block [mask-image:linear-gradient(to_right,transparent,black_35%)]"
      />
      <form onSubmit={enviar} className="relative space-y-3 p-5 sm:p-7 lg:max-w-[62%]">
        <p className="text-sm font-semibold text-primary">¡Hola, {nombre || "bienvenida"}!</p>
        <label htmlFor="que-necesitas" className="block text-2xl font-extrabold leading-tight sm:text-3xl">
          ¿Qué necesitas comprar?
        </label>
        <p className="text-sm text-muted-foreground">Escríbelo como lo dirías. Te mostramos si otras bodegas de tu zona compran lo mismo y cuánto ahorras.</p>
        <Textarea
          id="que-necesitas"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Ej: necesito 12 botellas de aceite para el viernes"
          className="min-h-[76px] bg-card text-base"
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" size="lg">
            Hacer mi pedido <ArrowRight />
          </Button>
          <Link to="/catalogo" className="text-sm font-semibold text-primary hover:underline">
            o elígelo en el catálogo
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          Prueba con:
          {EJEMPLOS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => enviar(undefined, t)}
              className="rounded-full bg-card px-2.5 py-1 font-semibold text-primary hover:bg-lila"
            >
              {t}
            </button>
          ))}
        </div>
        {ahorro > 0 && (
          <Link
            to="/compras"
            className="inline-flex items-center gap-1.5 rounded-full bg-exito-suave px-3 py-1 text-sm font-semibold text-exito hover:underline"
          >
            <PiggyBank className="size-4" /> Podrías ahorrar {soles(ahorro)} uniéndote a las compras cerca de ti
          </Link>
        )}
      </form>
      <img src="/img/inicio.webp" alt="" className="block h-28 w-full object-cover object-[center_20%] [mask-image:linear-gradient(to_bottom,transparent,black_35%)] sm:h-36 lg:hidden" />
    </section>
  );
}

export default function Inicio() {
  const { cuenta } = useAuth();
  const { datos, error, cargando, recargar } = useApi<TInicio>("/inicio");
  const { datos: compras } = useApi<Compra[]>("/compras");
  const { datos: necesidades } = useApi<Necesidad[]>("/necesidades");

  if (error) return <ErrorCarga mensaje={error} reintentar={recargar} />;
  if (cargando && !datos) return <CargandoLista filas={4} />;
  if (!datos) return null;
  const hoy = datos.comprasCercanas[0]?.hoy ?? compras?.[0]?.hoy ?? new Date().toISOString().slice(0, 10);
  const nombre = cuenta?.negocio?.responsable?.split(/\s+/)[0] ?? "";

  // Lo que ahorraría con los pedidos guardados en las compras abiertas, más lo que ya ahorra donde participa.
  const abiertas = (compras ?? []).filter((c) => c.puedeUnirse);
  const ahorroTotal = abiertas.reduce((s, c) => s + Math.max(0, c.simulacion?.ahorro.monto ?? 0), 0) + Number(datos.ahorroEstimado);
  const enCurso = (necesidades ?? []).filter((n) => n.estado === "ACTIVA" || n.estado === "EN_COMPRA").slice(0, 4);
  const entregas = datos.proximasFechas.filter((f) => f.tipo === "ENTREGA").slice(0, 3);
  const cercanas = datos.comprasCercanas.filter((c) => !c.miParticipacion).slice(0, 2);

  return (
    <div className="space-y-6">
      <QueNecesitas nombre={nombre} ahorro={ahorroTotal} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Mis pedidos en curso */}
        <Card className="p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <ClipboardList className="size-5 text-primary" /> Tus pedidos en curso
            </h2>
            <Link to="/pedidos" className="shrink-0 text-sm font-semibold text-primary hover:underline">
              Ver todos
            </Link>
          </div>
          {enCurso.length ? (
            <ul className="divide-y">
              {enCurso.map((n) => (
                <li key={n.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <ImagenProducto nombre={n.producto.nombre} imagen={n.producto.imagen} className="size-12 bg-secondary" />
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{n.producto.nombre}</p>
                      <p className="text-sm text-muted-foreground">
                        {n.cantidad} {n.producto.unidad} · para el <b className="text-foreground">{fechaConDia(n.fechaRequerida)}</b>
                      </p>
                    </div>
                  </div>
                  <Link to="/pedidos" className="sm:max-w-[55%]">
                    <SituacionPedido n={n} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-3 text-sm text-muted-foreground">No tienes pedidos en curso. Escribe arriba lo que necesitas.</p>
          )}
        </Card>

        {/* Próximas entregas: la fecha, grande y aparte */}
        <Card className="p-4 sm:p-5">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">
            <Truck className="size-5 text-exito" /> Próximas entregas
          </h2>
          {entregas.length ? (
            <ol className="space-y-2">
              {entregas.map((f, i) => {
                const contenido = (
                  <div className="flex items-center gap-3">
                    <div className="w-14 shrink-0 rounded-xl bg-exito-suave py-1.5 text-center text-exito">
                      <div className="text-xl font-extrabold leading-none">{fechaCorta(f.fecha).split(" ")[0]}</div>
                      <div className="text-xs font-semibold">{fechaCorta(f.fecha).split(" ")[1]}</div>
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold leading-snug">{f.texto}</p>
                      <p className="text-xs text-muted-foreground">{relativo(f.fecha, hoy)}</p>
                    </div>
                  </div>
                );
                return (
                  <li key={i}>
                    {f.compraId ? (
                      <Link to={`/compras/${f.compraId}`} className="block rounded-xl p-1.5 hover:bg-muted">
                        {contenido}
                      </Link>
                    ) : (
                      <div className="p-1.5">{contenido}</div>
                    )}
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <CalendarClock className="mt-0.5 size-4 shrink-0" /> Cuando una compra se confirme, aquí verás qué día llega tu pedido.
            </p>
          )}
        </Card>
      </div>

      {/* Compras en grupo cerca de ti */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Sparkles className="size-5 text-primary" /> Compras en grupo cerca de ti
          </h2>
          <Link to="/compras" className="shrink-0 text-sm font-semibold text-primary hover:underline">
            Ver todas
          </Link>
        </div>
        {cercanas.length ? (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {cercanas.map((c) => (
              <TarjetaCompra key={c.id} compra={c} />
            ))}
          </div>
        ) : (
          <Vacio
            icono={<Sparkles />}
            titulo="No hay compras abiertas por ahora"
            texto="Haz tu pedido: si no hay compra, puedes proponerla para que otras bodegas se sumen."
          />
        )}
      </section>
    </div>
  );
}
