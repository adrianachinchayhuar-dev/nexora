package pe.nexora.web;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import pe.nexora.config.UsuarioActual;
import pe.nexora.servicio.CuentaServicio;
import pe.nexora.servicio.RecuperacionServicio;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class CuentaControlador {
    private final CuentaServicio cuentas;
    private final UsuarioActual actual;
    private final RecuperacionServicio recuperacion;

    public CuentaControlador(CuentaServicio cuentas, UsuarioActual actual, RecuperacionServicio recuperacion) {
        this.cuentas = cuentas;
        this.actual = actual;
        this.recuperacion = recuperacion;
    }

    /** IP del cliente; detrás de un proxy en la nube llega en X-Forwarded-For. */
    private static String ip(HttpServletRequest request) {
        String reenviada = request.getHeader("X-Forwarded-For");
        return reenviada != null && !reenviada.isBlank() ? reenviada.split(",")[0].trim() : request.getRemoteAddr();
    }

    @GetMapping("/salud")
    public Map<String, String> salud() {
        return Map.of("estado", "ok");
    }

    @GetMapping("/zonas")
    public List<Dto.ZonaVista> zonas() {
        return cuentas.zonas();
    }

    @PostMapping("/auth/registro")
    @ResponseStatus(HttpStatus.CREATED)
    public Dto.SesionVista registro(@Valid @RequestBody Dto.RegistroRequest req, HttpServletRequest request) {
        return cuentas.registrar(req, ip(request));
    }

    /** Envía un código al correo. Responde lo mismo exista o no la cuenta. */
    @PostMapping("/auth/recuperar")
    public Dto.MensajeVista recuperar(@Valid @RequestBody Dto.RecuperarRequest req) {
        recuperacion.solicitar(req.email());
        return new Dto.MensajeVista("Si el correo está registrado, te enviamos un código de 6 dígitos. Revisa tu bandeja y la carpeta de spam.");
    }

    @PostMapping("/auth/restablecer")
    public Dto.MensajeVista restablecer(@Valid @RequestBody Dto.RestablecerRequest req) {
        recuperacion.restablecer(req.email(), req.codigo(), req.password());
        return new Dto.MensajeVista("Listo, tu contraseña cambió. Ingresa con la nueva.");
    }

    @PostMapping("/auth/login")
    public Dto.SesionVista login(@Valid @RequestBody Dto.LoginRequest req) {
        return cuentas.ingresar(req);
    }

    @PostMapping("/auth/salir")
    public Dto.MensajeVista salir(HttpServletRequest request) {
        String cabecera = request.getHeader("Authorization");
        cuentas.salir(cabecera != null && cabecera.startsWith("Bearer ") ? cabecera.substring(7).trim() : null);
        return new Dto.MensajeVista("Sesión cerrada.");
    }

    @GetMapping("/auth/yo")
    public Dto.CuentaVista yo() {
        return cuentas.cuenta(actual.id());
    }

    @PostMapping("/perfil/clave")
    public Dto.MensajeVista cambiarClave(@Valid @RequestBody Dto.CambiarClaveRequest req, HttpServletRequest request) {
        String cabecera = request.getHeader("Authorization");
        cuentas.cambiarClave(actual.id(), cabecera != null && cabecera.startsWith("Bearer ") ? cabecera.substring(7).trim() : null, req);
        return new Dto.MensajeVista("Listo, cambiaste tu contraseña. Las demás sesiones abiertas se cerraron.");
    }

    @PutMapping("/perfil")
    public Dto.CuentaVista perfil(@Valid @RequestBody Dto.PerfilRequest req) {
        return cuentas.actualizarPerfil(actual.id(), req);
    }
}
