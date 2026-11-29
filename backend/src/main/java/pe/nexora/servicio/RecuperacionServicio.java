package pe.nexora.servicio;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pe.nexora.config.ApiException;
import pe.nexora.config.LimiteIntentos;
import pe.nexora.config.Reloj;
import pe.nexora.dominio.RecuperacionClave;
import pe.nexora.dominio.Usuario;
import pe.nexora.repositorio.RecuperacionClaveRepositorio;
import pe.nexora.repositorio.SesionRepositorio;
import pe.nexora.repositorio.UsuarioRepositorio;

import java.security.SecureRandom;

/**
 * «Olvidé mi contraseña»: envía un código de 6 dígitos al correo y permite crear una contraseña nueva.
 * - La respuesta es la misma exista o no la cuenta, para no revelar qué correos están registrados.
 * - El código se guarda cifrado con BCrypt, vence en 15 minutos y se invalida tras 5 intentos fallidos.
 * - Al cambiar la contraseña se cierran todas las sesiones abiertas de esa cuenta.
 */
@Service
public class RecuperacionServicio {
    static final int MINUTOS = 15;
    static final int MAX_INTENTOS = 5;
    private static final SecureRandom AZAR = new SecureRandom();

    private final UsuarioRepositorio usuarios;
    private final RecuperacionClaveRepositorio codigos;
    private final SesionRepositorio sesiones;
    private final PasswordEncoder codificador;
    private final CorreoServicio correo;
    private final LimiteIntentos limites;
    private final Reloj reloj;

    public RecuperacionServicio(UsuarioRepositorio usuarios, RecuperacionClaveRepositorio codigos, SesionRepositorio sesiones,
                                PasswordEncoder codificador, CorreoServicio correo, LimiteIntentos limites, Reloj reloj) {
        this.usuarios = usuarios;
        this.codigos = codigos;
        this.sesiones = sesiones;
        this.codificador = codificador;
        this.correo = correo;
        this.limites = limites;
        this.reloj = reloj;
    }

    @Transactional
    public void solicitar(String email) {
        limites.recuperar(email);
        Usuario u = usuarios.findByEmailIgnoreCase(email.trim()).filter(x -> "ACTIVO".equals(x.estado)).orElse(null);
        if (u == null) {
            return; // misma respuesta: no revelamos si el correo existe
        }
        // Solo vale el último código pedido.
        var anteriores = codigos.findByUsuarioIdAndUsadoFalse(u.id);
        anteriores.forEach(c -> c.usado = true);
        codigos.saveAll(anteriores);

        String codigo = String.format("%06d", AZAR.nextInt(1_000_000));
        RecuperacionClave r = new RecuperacionClave();
        r.usuarioId = u.id;
        r.codigoHash = codificador.encode(codigo);
        r.expiraEn = reloj.ahora().plusMinutes(MINUTOS);
        r.intentos = 0;
        r.usado = false;
        r.creadoEn = reloj.ahora();
        codigos.save(r);
        correo.enviarCodigo(u.email, codigo, MINUTOS);
    }

    @Transactional(noRollbackFor = ApiException.class)
    public void restablecer(String email, String codigo, String nuevaClave) {
        Usuario u = usuarios.findByEmailIgnoreCase(email.trim())
                .orElseThrow(() -> ApiException.invalido("El código no es válido o ya venció. Pide uno nuevo."));
        RecuperacionClave r = codigos.findFirstByUsuarioIdAndUsadoFalseOrderByCreadoEnDesc(u.id)
                .filter(x -> x.expiraEn.isAfter(reloj.ahora()) && x.intentos < MAX_INTENTOS)
                .orElseThrow(() -> ApiException.invalido("El código no es válido o ya venció. Pide uno nuevo."));
        if (!codificador.matches(codigo.trim(), r.codigoHash)) {
            r.intentos++;
            codigos.save(r);
            int quedan = MAX_INTENTOS - r.intentos;
            throw ApiException.invalido(quedan > 0
                    ? "Código incorrecto. Te quedan " + quedan + " intentos."
                    : "Código incorrecto. Pide un código nuevo.");
        }
        r.usado = true;
        codigos.save(r);
        u.passwordHash = codificador.encode(nuevaClave);
        usuarios.save(u);
        sesiones.deleteByUsuarioId(u.id);
        limites.loginCorrecto(u.email);
    }
}
