package pe.nexora.servicio;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

/**
 * Envía correos (por ahora, el código para recuperar la contraseña).
 * Si no hay un servidor de correo configurado (spring.mail.host vacío, como en desarrollo local),
 * escribe el código en la consola del backend para poder probar el flujo.
 */
@Service
public class CorreoServicio {
    private static final Logger LOG = LoggerFactory.getLogger(CorreoServicio.class);

    private final ObjectProvider<JavaMailSender> enviador;
    private final String host;
    private final String remitente;

    public CorreoServicio(ObjectProvider<JavaMailSender> enviador,
                          @Value("${spring.mail.host:}") String host,
                          @Value("${nexora.correo.remitente:NEXORA <no-responder@nexora.pe>}") String remitente) {
        this.enviador = enviador;
        this.host = host;
        this.remitente = remitente;
    }

    public void enviarCodigo(String para, String codigo, int minutos) {
        String texto = "Hola:\n\nTu código para crear una nueva contraseña en NEXORA es: " + codigo
                + "\n\nVence en " + minutos + " minutos. Si no lo pediste, ignora este correo: tu contraseña sigue igual.\n\nNEXORA";
        JavaMailSender correo = enviador.getIfAvailable();
        if (host == null || host.isBlank() || correo == null) {
            LOG.warn("[Modo desarrollo: sin servidor de correo] Código de recuperación para {}: {}", para, codigo);
            return;
        }
        SimpleMailMessage m = new SimpleMailMessage();
        m.setFrom(remitente);
        m.setTo(para);
        m.setSubject("Tu código de NEXORA: " + codigo);
        m.setText(texto);
        correo.send(m);
    }
}
