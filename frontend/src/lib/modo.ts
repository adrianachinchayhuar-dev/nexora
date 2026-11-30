/**
 * Modo demostración (como los «mocks» de otros proyectos, pero sin datos falsos en el frontend):
 * NEXORA siempre trabaja con el backend y la base de datos reales. Este interruptor solo muestra u oculta
 * los atajos de la sustentación: los botones «Entrar con datos de prueba», la insignia «Datos de prueba»
 * y la página para restablecerlos.
 *
 * Se activa con VITE_MODO_DEMO=true (por ejemplo en frontend/.env.local). Sin esa variable la app se ve
 * como en producción.
 */
export const MODO_DEMO = import.meta.env.VITE_MODO_DEMO === "true";
