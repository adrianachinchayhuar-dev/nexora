import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, ClipboardList, PackageSearch, Plus, Search, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { CargandoLista, Encabezado, ErrorCarga, Vacio } from "@/components/comun";
import { ImagenProducto } from "@/components/compra";
import { useApi } from "@/lib/useApi";
import { soles } from "@/lib/formato";
import type { Categoria, Producto } from "@/lib/tipos";
import { cn } from "@/lib/utils";

const CLAVE_LISTA = "nexora.miLista";
function leerLista(): Producto[] {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_LISTA) ?? "[]") as Producto[];
  } catch {
    return [];
  }
}

export default function Catalogo() {
  const navegar = useNavigate();
  const [miLista, setMiLista] = useState<Producto[]>(leerLista);
  useEffect(() => {
    try {
      localStorage.setItem(CLAVE_LISTA, JSON.stringify(miLista));
    } catch {
      /* sin almacenamiento: la lista vive solo en esta visita */
    }
  }, [miLista]);
  const enLista = (p: Producto) => miLista.some((x) => x.id === p.id);
  const alternar = (p: Producto) => setMiLista((xs) => (xs.some((x) => x.id === p.id) ? xs.filter((x) => x.id !== p.id) : [...xs, p]));
  const guardarLista = () => {
    const ids = miLista.map((p) => p.id).join(",");
    setMiLista([]);
    navegar(`/pedidos/nuevo?producto=${ids}`);
  };
  const [categoria, setCategoria] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [q, setQ] = useState("");
  const { datos: categorias } = useApi<Categoria[]>("/categorias");
  const ruta = `/catalogo?categoria=${encodeURIComponent(categoria)}&q=${encodeURIComponent(q)}`;
  const { datos, error, cargando, recargar } = useApi<Producto[]>(ruta);

  return (
    <div>
      <Encabezado titulo="Catálogo" etiqueta="Productos" imagen="/img/cabeceras/catalogo.webp" descripcion="Elige lo que necesitas y agrégalo a tu lista." />
      <form
        className="mb-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setQ(busqueda.trim());
        }}
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Busca aceite, arroz, leche…"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            aria-label="Buscar producto"
          />
        </div>
        <Button type="submit" variant="outline">
          Buscar
        </Button>
      </form>
      <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Categorías">
        {[{ id: "", nombre: "Todo" }, ...(categorias ?? [])].map((c) => (
          <button
            key={c.id}
            onClick={() => setCategoria(c.id)}
            aria-pressed={categoria === c.id}
            className={cn(
              "rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors",
              categoria === c.id ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted",
            )}
          >
            {c.nombre}
          </button>
        ))}
      </div>

      <p className="mb-5 flex items-center gap-2 rounded-2xl bg-exito-suave px-4 py-2.5 text-sm text-exito">
        <Users className="size-4 shrink-0" />
        <span>
          <b>Precio en grupo:</b> mientras más bodegas de tu zona compran el mismo producto, menos paga cada una.
        </span>
      </p>

      <div className={cn("grid grid-cols-1 gap-5", miLista.length > 0 && "lg:grid-cols-[minmax(0,1fr)_280px]")}>
        <div className="min-w-0">
          {error && <ErrorCarga mensaje={error} reintentar={recargar} />}
          {cargando && !datos && <CargandoLista />}
          {datos && datos.length === 0 && <Vacio icono={<PackageSearch />} titulo="No encontramos productos" texto="Prueba con otra palabra o categoría." />}
          <div className={cn("grid grid-cols-2 gap-4 md:grid-cols-3", miLista.length > 0 ? "2xl:grid-cols-4" : "xl:grid-cols-4")}>
            {datos?.map((p) => {
              const orden = [...p.tramos].sort((x, y) => x.desde - y.desde);
              const sola = orden[0].precio;
              const grupo = orden[orden.length - 1].precio;
              const descuento = Math.round((1 - grupo / sola) * 100);
              const u = p.unidad.replace(/s$/, "");
              return (
                <Card key={p.id} className="flex flex-col overflow-hidden">
                  <div className="relative">
                    <ImagenProducto nombre={p.nombre} imagen={p.imagen} className="aspect-square w-full rounded-none bg-secondary/60 p-3" />
                    {p.compraAbierta && (
                      <span className="absolute left-2 top-2 rounded-full bg-exito px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">Compra abierta</span>
                    )}
                    {descuento > 0 && (
                      <span className="absolute right-2 top-2 rounded-full bg-naranja px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
                        −{descuento} %
                      </span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col gap-2 p-3 sm:p-4">
                    <div>
                      <h3 className="font-bold leading-tight">{p.nombre}</h3>
                      <p className="text-xs text-muted-foreground">
                        {p.marca} · {p.presentacion}
                      </p>
                    </div>
                    <div className="mt-auto">
                      <p className="text-xs font-semibold text-exito">En grupo, desde</p>
                      <p className="flex flex-wrap items-baseline gap-x-2">
                        <span className="text-2xl font-extrabold text-exito">{soles(grupo)}</span>
                        <span className="text-xs text-muted-foreground">
                          sola <s>{soles(sola)}</s> por {u}
                        </span>
                      </p>
                    </div>
                    {p.compraAbierta ? (
                      <Button asChild size="sm" className="w-full">
                        <Link to={`/compras/${p.compraAbierta.id}`}>Ver la compra</Link>
                      </Button>
                    ) : (
                      <Button size="sm" variant={enLista(p) ? "secondary" : "outline"} className="w-full" onClick={() => alternar(p)} aria-pressed={enLista(p)}>
                        {enLista(p) ? <Check /> : <Plus />} {enLista(p) ? "En mi lista" : "Agregar"}
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
        {miLista.length > 0 && (
          <Card className="h-fit p-5 lg:sticky lg:top-20">
            <div className="flex items-center gap-2">
              <ClipboardList className="size-5 text-primary" />
              <h2 className="text-lg font-bold">Mi lista ({miLista.length})</h2>
            </div>
            <>
              <ul className="mt-3 space-y-2">
                {miLista.map((p) => (
                  <li key={p.id} className="flex items-center gap-2.5 rounded-xl bg-muted/60 p-2">
                    <ImagenProducto nombre={p.nombre} imagen={p.imagen} className="size-9" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{p.nombre}</p>
                      <p className="truncate text-xs text-muted-foreground">{p.presentacion}</p>
                    </div>
                    <button
                      onClick={() => alternar(p)}
                      className="rounded-full p-1 text-muted-foreground hover:bg-card hover:text-foreground"
                      aria-label={`Quitar ${p.nombre}`}
                    >
                      <X className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
              <Button className="mt-4 w-full" onClick={guardarLista}>
                Guardar mi pedido
              </Button>
              <p className="mt-2 text-center text-xs text-muted-foreground">En el siguiente paso pones cantidades y fecha.</p>
            </>
          </Card>
        )}
      </div>
    </div>
  );
}
