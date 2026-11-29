package pe.nexora.repositorio;

import org.springframework.data.jpa.repository.JpaRepository;
import pe.nexora.dominio.RecuperacionClave;

import java.util.List;
import java.util.Optional;

public interface RecuperacionClaveRepositorio extends JpaRepository<RecuperacionClave, Long> {
    Optional<RecuperacionClave> findFirstByUsuarioIdAndUsadoFalseOrderByCreadoEnDesc(Long usuarioId);

    List<RecuperacionClave> findByUsuarioIdAndUsadoFalse(Long usuarioId);
}
