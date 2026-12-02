import { useCallback, useEffect, useRef, useState } from "react";
import { get } from "./api";

/** Aviso para que las pantallas abiertas vuelvan a consultar sus datos (por ejemplo, al llegar una notificación). */
export const EVENTO_ACTUALIZAR = "nexora:actualizar";
export const pedirActualizacion = () => window.dispatchEvent(new Event(EVENTO_ACTUALIZAR));

/**
 * Carga datos de la API y permite recargarlos.
 * Se recarga solo cuando llega el evento «nexora:actualizar» y, si se indica `cada`, cada tantos milisegundos mientras la pestaña está visible.
 * Las recargas con datos ya mostrados son silenciosas: no hay parpadeo.
 */
export function useApi<T>(ruta: string | null, opciones?: { cada?: number }) {
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const vigente = useRef(0);
  const conDatos = useRef(false);

  const recargar = useCallback(async () => {
    if (!ruta) return;
    const id = ++vigente.current;
    if (!conDatos.current) setCargando(true);
    try {
      const d = await get<T>(ruta);
      if (id === vigente.current) {
        conDatos.current = true;
        setDatos(d);
        setError(null);
      }
    } catch (e) {
      if (id === vigente.current) setError(e instanceof Error ? e.message : "Error al cargar.");
    } finally {
      if (id === vigente.current) setCargando(false);
    }
  }, [ruta]);

  useEffect(() => {
    conDatos.current = false;
    recargar();
  }, [recargar]);

  useEffect(() => {
    const alerta = () => recargar();
    window.addEventListener(EVENTO_ACTUALIZAR, alerta);
    const cada = opciones?.cada;
    const t = cada
      ? window.setInterval(() => {
          if (document.visibilityState === "visible") recargar();
        }, cada)
      : undefined;
    return () => {
      window.removeEventListener(EVENTO_ACTUALIZAR, alerta);
      if (t) window.clearInterval(t);
    };
  }, [recargar, opciones?.cada]);

  return { datos, error, cargando, recargar, setDatos };
}
