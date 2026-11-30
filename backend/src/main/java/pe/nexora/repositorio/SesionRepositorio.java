package pe.nexora.repositorio;

import org.springframework.data.jpa.repository.JpaRepository;
import pe.nexora.dominio.Sesion;

public interface SesionRepositorio extends JpaRepository<Sesion, String> {
    /** Cierra todas las sesiones de un usuario (por ejemplo, al cambiar su contraseña). */
    void deleteByUsuarioId(Long usuarioId);

    /** Cierra las demás sesiones de un usuario y deja abierta la que se está usando. */
    void deleteByUsuarioIdAndTokenNot(Long usuarioId, String token);
}
