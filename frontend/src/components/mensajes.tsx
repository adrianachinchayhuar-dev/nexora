import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { EyeOff, HelpCircle, MessageCircle, Send } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Girando } from "@/components/comun";
import { get, post } from "@/lib/api";
import { fechaCorta, haceTiempo } from "@/lib/formato";
import type { ChatMensaje, MensajesCompra } from "@/lib/tipos";
import { cn } from "@/lib/utils";

/** Repite una consulta cada `ms` milisegundos mientras la pantalla está abierta (mensajería sin WebSocket). */
export function useConsultaPeriodica(fn: () => void, ms = 5000) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") ref.current();
    }, ms);
    return () => window.clearInterval(t);
  }, [ms]);
}

const hora = (iso: string) => new Date(iso).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", hour12: true });
const diaLocal = (d: Date) => d.toLocaleDateString("en-CA");

/** «Hoy», «Ayer» o la fecha, para separar los mensajes por día. */
function etiquetaDia(iso: string): string {
  const dia = iso.slice(0, 10);
  const hoy = new Date();
  const ayer = new Date();
  ayer.setDate(hoy.getDate() - 1);
  if (dia === diaLocal(hoy)) return "Hoy";
  if (dia === diaLocal(ayer)) return "Ayer";
  return fechaCorta(dia);
}

export function Burbujas({
  mensajes,
  yo,
  vacio,
  nombreOtro,
  lleno = false,
}: {
  mensajes: ChatMensaje[];
  yo: "NEGOCIO" | "PROVEEDOR";
  vacio?: ReactNode;
  /** Nombre que se muestra sobre los mensajes de la otra persona. */
  nombreOtro?: string;
  /** Ocupa todo el alto disponible y se desplaza por dentro. */
  lleno?: boolean;
}) {
  const fin = useRef<HTMLDivElement>(null);
  useEffect(() => {
    fin.current?.scrollIntoView({ block: "nearest" });
  }, [mensajes.length]);
  if (!mensajes.length) return typeof vacio === "string" ? <p className="py-6 text-center text-sm text-muted-foreground">{vacio}</p> : <>{vacio}</>;
  return (
    <div className={cn("space-y-2 overflow-y-auto pr-1", lleno ? "min-h-0 flex-1" : "max-h-[360px]")}>
      {mensajes.map((m, i) => {
        const mio = m.autor === yo;
        const nuevoDia = i === 0 || m.creadoEn.slice(0, 10) !== mensajes[i - 1].creadoEn.slice(0, 10);
        const primeroDeRacha = i === 0 || mensajes[i - 1].autor !== m.autor || nuevoDia;
        return (
          <div key={m.id}>
            {nuevoDia && (
              <div className="my-3 flex justify-center">
                <span className="rounded-full bg-muted px-3 py-0.5 text-xs font-semibold text-muted-foreground">{etiquetaDia(m.creadoEn)}</span>
              </div>
            )}
            <div className={cn("flex", mio ? "justify-end" : "justify-start")}>
              <div className="max-w-[85%]">
                {!mio && nombreOtro && primeroDeRacha && <p className="mb-0.5 px-1 text-xs font-semibold text-muted-foreground">{nombreOtro}</p>}
                <div className={cn("rounded-2xl px-3.5 py-2 text-sm", mio ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm bg-muted")}>
                  <p className="whitespace-pre-wrap break-words">{m.texto}</p>
                  <p className={cn("mt-0.5 text-right text-[11px]", mio ? "text-primary-foreground/75" : "text-muted-foreground")}>{hora(m.creadoEn)}</p>
                </div>
              </div>
            </div>
          </div>
        );
      })}
      <div ref={fin} />
    </div>
  );
}

export function CajaEscribir({
  onEnviar,
  placeholder,
  boton = "Enviar",
  deshabilitado,
  id,
  valor,
  onValor,
}: {
  onEnviar: (texto: string) => Promise<boolean>;
  placeholder: string;
  boton?: string;
  deshabilitado?: boolean;
  id: string;
  /** Si se pasan, el texto lo controla quien llama (para insertar mensajes sugeridos). */
  valor?: string;
  onValor?: (v: string) => void;
}) {
  const [propio, setPropio] = useState("");
  const texto = valor ?? propio;
  const setTexto = onValor ?? setPropio;
  const [enviando, setEnviando] = useState(false);
  const enviar = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!texto.trim()) return;
    setEnviando(true);
    if (await onEnviar(texto.trim())) setTexto("");
    setEnviando(false);
  };
  return (
    <form onSubmit={enviar} className="flex items-end gap-2">
      <Textarea
        id={id}
        aria-label={placeholder}
        value={texto}
        maxLength={500}
        disabled={deshabilitado}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            enviar();
          }
        }}
        placeholder={placeholder}
        className="min-h-[44px] flex-1 resize-none"
        rows={2}
      />
      <Button type="submit" disabled={deshabilitado || enviando || !texto.trim()}>
        {enviando ? <Girando /> : <Send />} {boton}
      </Button>
    </form>
  );
}

type Pestana = "preguntas" | "chat";

const SUGERENCIAS = ["¿A qué hora llegan?", "¿Puedo pagar contra entrega?", "¿Pueden dejarlo en esta dirección?"];

/**
 * Preguntas anónimas y chat privado de una compra, vistos por el bodeguero.
 * `solo` muestra una sola parte: las preguntas viven en la compra y el chat en Mensajes.
 */
export function MensajesDeCompra({ compraId, inicial = "preguntas", solo }: { compraId: number | string; inicial?: Pestana; solo?: Pestana }) {
  const [datos, setDatos] = useState<MensajesCompra | null>(null);
  const [eleccion, setPestana] = useState<Pestana>(solo ?? inicial);
  const [borrador, setBorrador] = useState("");
  const pestana = solo ?? eleccion;
  const cargar = useCallback(() => {
    get<MensajesCompra>(`/compras/${compraId}/mensajes`)
      .then(setDatos)
      .catch(() => undefined);
  }, [compraId]);
  useEffect(() => {
    cargar();
  }, [cargar]);
  useEffect(() => setPestana(inicial), [inicial]);
  useConsultaPeriodica(cargar, 5000);

  const enviar = (ruta: "preguntas" | "chat", exito: string) => async (texto: string) => {
    try {
      setDatos(await post<MensajesCompra>(`/compras/${compraId}/${ruta}`, { texto }));
      toast.success(exito);
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo enviar.");
      return false;
    }
  };

  const enviarChat = async (texto: string) => {
    const ok = await enviar("chat", "Mensaje enviado.")(texto);
    if (ok) setBorrador("");
    return ok;
  };

  const pendientes = datos?.preguntas.filter((p) => !p.respuesta).length ?? 0;
  return (
    <div className={cn(solo === "chat" ? "flex h-full min-h-0 flex-col gap-3" : "space-y-4")}>
      {!solo && (
        <div className="flex gap-1 rounded-full bg-muted p-1" role="tablist">
          {(
            [
              ["preguntas", `Preguntas de la compra${datos ? ` (${datos.preguntas.length})` : ""}`, HelpCircle],
              ["chat", "Chat con el proveedor", MessageCircle],
            ] as const
          ).map(([clave, texto, Icono]) => (
            <button
              key={clave}
              role="tab"
              aria-selected={pestana === clave}
              onClick={() => setPestana(clave)}
              className={cn(
                "flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold transition-colors",
                pestana === clave ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icono className="size-4" /> {texto}
            </button>
          ))}
        </div>
      )}

      {!datos ? (
        <div className="flex justify-center py-6 text-primary">
          <Girando />
        </div>
      ) : pestana === "preguntas" ? (
        <div className="space-y-3">
          <p className="flex items-start gap-2 rounded-xl bg-secondary/60 px-3 py-2 text-xs text-secondary-foreground">
            <EyeOff className="mt-0.5 size-4 shrink-0" /> Las preguntas son anónimas: todas las bodegas de la compra ven la pregunta y la respuesta, pero nadie
            sabe quién preguntó.
          </p>
          {datos.preguntas.length ? (
            <ul className="space-y-2">
              {datos.preguntas.map((p) => (
                <li key={p.id} className="rounded-xl border p-3 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold">{p.texto}</p>
                    {p.mia && <Badge variant="secondary">Tu pregunta</Badge>}
                  </div>
                  {p.respuesta ? (
                    <p className="mt-1.5 rounded-lg bg-exito-suave px-3 py-2 text-exito">
                      <b>{datos.proveedor.replace(/\s*\(.*\)$/, "")}:</b> {p.respuesta}
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-muted-foreground">Esperando respuesta del proveedor · {haceTiempo(p.creadaEn)}</p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-3 text-center text-sm text-muted-foreground">Aún no hay preguntas. ¡Haz la primera!</p>
          )}
          {datos.puedeEscribir && (
            <CajaEscribir
              id={`pregunta-${compraId}`}
              placeholder="Ej: ¿Viene en caja o suelto?"
              boton="Preguntar"
              onEnviar={enviar("preguntas", "Pregunta publicada de forma anónima.")}
            />
          )}
          {pendientes > 0 && (
            <p className="text-xs text-muted-foreground">{pendientes} pregunta(s) esperan respuesta. Te avisaremos cuando el proveedor responda.</p>
          )}
        </div>
      ) : (
        <div className={cn(solo === "chat" ? "flex min-h-0 flex-1 flex-col gap-3" : "space-y-3")}>
          <p className="shrink-0 rounded-xl bg-secondary/60 px-3 py-2 text-xs text-secondary-foreground">
            Chat privado con <b>{datos.proveedor.replace(/\s*\(.*\)$/, "")}</b>: solo tú y el proveedor lo ven.
          </p>
          {datos.chat.length === 0 ? (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 py-4 text-center">
              <span className="flex size-14 items-center justify-center rounded-full bg-secondary text-primary">
                <MessageCircle className="size-7" />
              </span>
              <div>
                <p className="font-bold">Aún no le escribes a {datos.proveedor.replace(/\s*\(.*\)$/, "")}</p>
                <p className="text-sm text-muted-foreground">Toca una frase para empezar o escribe lo tuyo.</p>
              </div>
              {datos.puedeEscribir && (
                <div className="flex flex-wrap justify-center gap-2">
                  {SUGERENCIAS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setBorrador(t)}
                      className="rounded-full border bg-card px-3.5 py-1.5 text-sm font-semibold text-primary hover:bg-secondary"
                    >
                      {t}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <Burbujas mensajes={datos.chat} yo="NEGOCIO" nombreOtro={datos.proveedor.replace(/\s*\(.*\)$/, "")} lleno={solo === "chat"} />
          )}
          {datos.puedeEscribir ? (
            <div className="shrink-0">
              <CajaEscribir id={`chat-${compraId}`} placeholder="Escribe tu mensaje…" valor={borrador} onValor={setBorrador} onEnviar={enviarChat} />
            </div>
          ) : (
            <p className="text-center text-xs text-muted-foreground">Esta compra ya no recibe mensajes.</p>
          )}
        </div>
      )}
    </div>
  );
}
