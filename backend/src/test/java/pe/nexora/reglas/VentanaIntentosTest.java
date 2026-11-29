package pe.nexora.reglas;

import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class VentanaIntentosTest {

    private static final LocalDateTime T0 = LocalDateTime.of(2026, 11, 30, 10, 0);

    @Test
    void bloqueaAlLlegarAlMaximoDentroDeLaVentana() {
        VentanaIntentos v = new VentanaIntentos(5, Duration.ofMinutes(15));
        for (int i = 0; i < 4; i++) {
            v.anotar("login:ana@correo.pe", T0.plusMinutes(i));
        }
        assertFalse(v.bloqueado("login:ana@correo.pe", T0.plusMinutes(4)));
        v.anotar("login:ana@correo.pe", T0.plusMinutes(4));
        assertTrue(v.bloqueado("login:ana@correo.pe", T0.plusMinutes(5)));
    }

    @Test
    void seLiberaCuandoPasaLaVentana() {
        VentanaIntentos v = new VentanaIntentos(3, Duration.ofMinutes(15));
        for (int i = 0; i < 3; i++) {
            v.anotar("k", T0);
        }
        assertTrue(v.bloqueado("k", T0.plusMinutes(14)));
        assertFalse(v.bloqueado("k", T0.plusMinutes(15)));
    }

    @Test
    void indicaLosMinutosDeEspera() {
        VentanaIntentos v = new VentanaIntentos(2, Duration.ofMinutes(15));
        v.anotar("k", T0);
        v.anotar("k", T0.plusMinutes(1));
        assertEquals(11L, v.minutosDeEspera("k", T0.plusMinutes(5)));
        assertEquals(0L, v.minutosDeEspera("otra", T0));
    }

    @Test
    void limpiarQuitaLosIntentosYCadaClaveVaPorSeparado() {
        VentanaIntentos v = new VentanaIntentos(1, Duration.ofHours(1));
        v.anotar("a", T0);
        v.anotar("b", T0);
        assertTrue(v.bloqueado("a", T0));
        v.limpiar("a");
        assertFalse(v.bloqueado("a", T0));
        assertTrue(v.bloqueado("b", T0));
    }
}
