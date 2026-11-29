package pe.nexora.dominio;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

/** Código de recuperación de contraseña. Solo se guarda su hash. */
@Entity
@Table(name = "recuperacion_clave")
public class RecuperacionClave {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id")
    public Long id;
    @Column(name = "usuario_id")
    public Long usuarioId;
    @Column(name = "codigo_hash")
    public String codigoHash;
    @Column(name = "expira_en")
    public LocalDateTime expiraEn;
    @Column(name = "intentos")
    public int intentos;
    @Column(name = "usado")
    public boolean usado;
    @Column(name = "creado_en")
    public LocalDateTime creadoEn;
}
