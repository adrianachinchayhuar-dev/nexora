/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "true": muestra los accesos de la demo (botones «Entrar con datos de prueba», insignia y página de datos de prueba). */
  readonly VITE_MODO_DEMO?: string;
  readonly VITE_API_BASE?: string;
}
