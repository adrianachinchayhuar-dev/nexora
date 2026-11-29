package pe.nexora.reglas;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Cuenta intentos por clave (por ejemplo «login:ana@correo.pe») dentro de una ventana de tiempo.
 * Clase pura, sin Spring: recibe la hora actual para poder probarla sola.
 * Vive en memoria: se reinicia si el servidor se reinicia (suficiente para un solo servidor en el piloto).
 */
public final class VentanaIntentos {
    private final int maximo;
    private final Duration ventana;
    private final Map<String, Deque<LocalDateTime>> intentos = new ConcurrentHashMap<>();

    public VentanaIntentos(int maximo, Duration ventana) {
        this.maximo = maximo;
        this.ventana = ventana;
    }

    /** true si la clave ya llegó al máximo de intentos dentro de la ventana. */
    public boolean bloqueado(String clave, LocalDateTime ahora) {
        Deque<LocalDateTime> cola = intentos.get(clave);
        if (cola == null) {
            return false;
        }
        synchronized (cola) {
            limpiarViejos(cola, ahora);
            return cola.size() >= maximo;
        }
    }

    /** Minutos que faltan para que se libere la clave (0 si no está bloqueada). */
    public long minutosDeEspera(String clave, LocalDateTime ahora) {
        Deque<LocalDateTime> cola = intentos.get(clave);
        if (cola == null) {
            return 0;
        }
        synchronized (cola) {
            limpiarViejos(cola, ahora);
            if (cola.size() < maximo) {
                return 0;
            }
            return Math.max(1, Duration.between(ahora, cola.peekFirst().plus(ventana)).toMinutes() + 1);
        }
    }

    public void anotar(String clave, LocalDateTime ahora) {
        Deque<LocalDateTime> cola = intentos.computeIfAbsent(clave, k -> new ArrayDeque<>());
        synchronized (cola) {
            limpiarViejos(cola, ahora);
            cola.addLast(ahora);
        }
    }

    public void limpiar(String clave) {
        intentos.remove(clave);
    }

    private void limpiarViejos(Deque<LocalDateTime> cola, LocalDateTime ahora) {
        LocalDateTime limite = ahora.minus(ventana);
        while (!cola.isEmpty() && !cola.peekFirst().isAfter(limite)) {
            cola.pollFirst();
        }
    }
}
