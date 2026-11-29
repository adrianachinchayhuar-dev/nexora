package pe.nexora.config;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import pe.nexora.reglas.VentanaIntentos;

import java.time.Duration;

/**
 * Límites contra abuso en el acceso:
 * - Inicio de sesión: 5 contraseñas equivocadas por correo → 15 minutos de espera.
 * - Registro: 5 cuentas por dirección IP por hora.
 * - Recuperar contraseña: 3 códigos por correo por hora.
 */
@Component
public class LimiteIntentos {
    private final Reloj reloj;
    private final VentanaIntentos login = new VentanaIntentos(5, Duration.ofMinutes(15));
    private final VentanaIntentos registro = new VentanaIntentos(5, Duration.ofHours(1));
    private final VentanaIntentos recuperacion = new VentanaIntentos(3, Duration.ofHours(1));

    public LimiteIntentos(Reloj reloj) {
        this.reloj = reloj;
    }

    public void revisarLogin(String email) {
        String clave = email.trim().toLowerCase();
        if (login.bloqueado(clave, reloj.ahora())) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Demasiados intentos fallidos. Espera "
                    + login.minutosDeEspera(clave, reloj.ahora()) + " minutos o recupera tu contraseña.");
        }
    }

    public void loginFallido(String email) {
        login.anotar(email.trim().toLowerCase(), reloj.ahora());
    }

    public void loginCorrecto(String email) {
        login.limpiar(email.trim().toLowerCase());
    }

    public void registrar(String ip) {
        if (registro.bloqueado(ip, reloj.ahora())) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Se crearon demasiadas cuentas desde esta conexión. Intenta más tarde.");
        }
        registro.anotar(ip, reloj.ahora());
    }

    public void recuperar(String email) {
        String clave = email.trim().toLowerCase();
        if (recuperacion.bloqueado(clave, reloj.ahora())) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Ya pediste varios códigos. Revisa tu correo o espera "
                    + recuperacion.minutosDeEspera(clave, reloj.ahora()) + " minutos.");
        }
        recuperacion.anotar(clave, reloj.ahora());
    }
}
