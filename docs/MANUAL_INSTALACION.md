# Manual de instalación de NEXORA

Guía paso a paso para instalar y ejecutar NEXORA en tu computadora, **sin necesidad de saber programar**: solo copia y pega los comandos.

> **Cómo usar esta guía:** sigue los pasos en orden. Cada comando va en un recuadro gris; cópialo completo, pégalo en la ventana negra o azul (PowerShell) y pulsa **Enter**. Cuando el manual diga "debe salir algo parecido a…", los números pueden variar un poco: lo importante es que no aparezca un error en rojo.

---

## Índice

1. [Qué es NEXORA y qué se va a instalar](#1-qué-es-nexora-y-qué-se-va-a-instalar)
2. [Requisitos: programas que necesitas](#2-requisitos-programas-que-necesitas)
3. [Descargar el proyecto](#3-descargar-el-proyecto)
4. [Encender la base de datos](#4-encender-la-base-de-datos)
5. [Encender el backend](#5-encender-el-backend)
6. [Encender el frontend](#6-encender-el-frontend)
7. [Cómo ingresar a la aplicación](#7-cómo-ingresar-a-la-aplicación)
8. [Usar otro puerto para el backend](#8-usar-otro-puerto-para-el-backend)
9. [Correo para «¿Olvidaste tu contraseña?» (opcional)](#9-correo-para-olvidaste-tu-contraseña-opcional)
10. [Apagar todo y volver a encenderlo otro día](#10-apagar-todo-y-volver-a-encenderlo-otro-día)
11. [Problemas frecuentes](#11-problemas-frecuentes)
12. [Lista final de comprobación](#12-lista-final-de-comprobación)
13. [Diferencias en macOS](#13-diferencias-en-macos)

---

## 1. Qué es NEXORA y qué se va a instalar

**NEXORA** es una plataforma web para bodegas de Lima. Las bodegas de una misma zona juntan sus pedidos en **compras en grupo** para conseguir mejores precios de un proveedor. Cada bodega decide si participa y ve cuánto ahorra antes de comprometerse.

Para que funcione en tu computadora hay que encender **tres piezas**:

| Pieza | Qué hace | Puerto |
|---|---|---|
| **Base de datos** (PostgreSQL, dentro de Docker) | Guarda la información: usuarios, pedidos, compras, mensajes | `5432` |
| **Backend** (Java + Spring Boot) | Es el "cerebro": aplica las reglas y responde al frontend | `8080` |
| **Frontend** (React + Vite) | Es lo que ves en el navegador | `5173` |

Cómo se conectan:

```text
  Tu navegador                Frontend                 Backend               Base de datos
 ┌────────────┐  abre  ┌──────────────────┐ /api ┌──────────────────┐     ┌─────────────────┐
 │  Chrome /  │ ─────▶ │ React + Vite     │ ───▶ │ Spring Boot      │ ──▶ │ PostgreSQL 16   │
 │  Edge      │        │ localhost:5173   │      │ localhost:8080   │     │ localhost:5432  │
 └────────────┘        └──────────────────┘      └──────────────────┘     └─────────────────┘
                                                                              (en Docker)
```

Tú solo abres **http://localhost:5173** en el navegador; el frontend se comunica solo con el backend, y este con la base de datos.

---

## 2. Requisitos: programas que necesitas

Este manual está escrito para **Windows 10/11** (principal). Si usas **macOS**, mira también la [sección 13](#13-diferencias-en-macos).

Instala estos programas **una sola vez**, en este orden:

| Programa | Versión mínima | Descarga oficial | Para qué sirve |
|---|---|---|---|
| **Git** | 2.40 o superior | https://git-scm.com/downloads | Descargar el proyecto desde GitHub |
| **JDK 21** (Eclipse Temurin) | 21 | https://adoptium.net | Permite ejecutar el backend (Java 21) |
| **Node.js LTS** | 18 o superior (recomendado: la versión "LTS") | https://nodejs.org | Permite ejecutar el frontend (incluye `npm`) |
| **Docker Desktop** | Última versión | https://www.docker.com/products/docker-desktop | Enciende la base de datos PostgreSQL |
| **IntelliJ IDEA Community** | Última versión | https://www.jetbrains.com/idea/download | Programa para encender el backend con botones (camino recomendado) |
| *VS Code* (opcional) | Última versión | https://code.visualstudio.com | Para mirar o editar archivos |
| *Apache Maven* (opcional) | 3.9 o superior | https://maven.apache.org/download.cgi | Solo si encenderás el backend por consola (camino B del paso 5). IntelliJ ya trae su propio Maven |

> Después de instalar **cada** programa, **cierra y vuelve a abrir PowerShell** antes de comprobarlo. Si no, Windows no lo reconoce todavía.

### 2.1 Git

1. Descarga el instalador de Windows desde https://git-scm.com/downloads.
2. Ábrelo y pulsa **Next** en todas las pantallas (las opciones por defecto sirven). Al final pulsa **Install**.
3. Comprueba:

```powershell
git --version
```

Debe salir algo parecido a: `git version 2.47.0.windows.1`

### 2.2 JDK 21 (Eclipse Temurin)

1. Entra a https://adoptium.net y descarga **Temurin 21 (LTS)** para Windows, en formato **.msi**.
2. Ábrelo. En la pantalla **Custom Setup** (Configuración personalizada) **activa** estas opciones (si ves un ícono de disco con una "X", haz clic y elige *Will be installed on local hard drive*):
   - **Add to PATH**
   - **Set JAVA_HOME variable**
3. Pulsa **Next** → **Install**.
4. Comprueba:

```powershell
java -version
```

Debe salir algo parecido a:

```text
openjdk version "21.0.5" 2024-10-15 LTS
OpenJDK Runtime Environment Temurin-21.0.5+11 (build 21.0.5+11-LTS)
```

> Lo importante es que empiece con **"21"**. Si dice 8, 11 o 17, mira el problema *"Versión de Java equivocada"* en la [sección 11](#11-problemas-frecuentes).

### 2.3 Node.js

1. Entra a https://nodejs.org y descarga la versión **LTS** (el botón verde de la izquierda).
2. Ábrelo y pulsa **Next** en todas las pantallas. No necesitas marcar la casilla de "herramientas adicionales".
3. Comprueba (son dos comandos):

```powershell
node -v
npm -v
```

Debe salir algo parecido a `v22.11.0` y `10.9.0`. Con que `node` sea **v18 o mayor** está bien.

### 2.4 Docker Desktop

1. Descarga **Docker Desktop for Windows** desde https://www.docker.com/products/docker-desktop.
2. Ejecuta el instalador y deja marcada la opción **Use WSL 2 instead of Hyper-V** (si aparece).
3. Cuando termine, **reinicia la computadora** si te lo pide.
4. Abre **Docker Desktop** desde el menú Inicio, acepta los términos de uso y espera a que abajo a la izquierda se vea **"Engine running"** (motor en ejecución, con un ícono verde). No necesitas crear cuenta: puedes omitir el inicio de sesión.
5. Comprueba:

```powershell
docker --version
```

Debe salir algo parecido a: `Docker version 27.3.1, build ce12230`

### 2.5 IntelliJ IDEA Community

1. Descarga **IntelliJ IDEA Community Edition** (la gratuita) desde https://www.jetbrains.com/idea/download.
2. Instálalo con las opciones por defecto. Puedes marcar *"Add 'bin' folder to the PATH"* y *"Create Desktop Shortcut"* (útil, pero no obligatorio).
3. Ábrelo una vez para confirmar que inicia (si pregunta por importar configuración, elige *Do not import*).

> **Atajo opcional:** si Windows tiene `winget`, puedes instalar varios de una sola vez en PowerShell:
> ```powershell
> winget install Git.Git
> winget install EclipseAdoptium.Temurin.21.JDK
> winget install OpenJS.NodeJS.LTS
> winget install Docker.DockerDesktop
> winget install JetBrains.IntelliJIDEA.Community
> ```
> Si algún comando falla, instala ese programa con el enlace de la tabla.

---

## 3. Descargar el proyecto

### Opción A (recomendada): con Git

1. Crea una carpeta para el proyecto y entra en ella. Abre **PowerShell** (menú Inicio → escribe `PowerShell` → Enter) y pega:

```powershell
mkdir C:\NEXORA
cd C:\NEXORA
git clone https://github.com/adrianachinchayhuar-dev/nexora
```

Esto crea la carpeta **`C:\NEXORA\nexora`** con todo el proyecto.

2. Entra a la carpeta del proyecto:

```powershell
cd C:\NEXORA\nexora
```

### Opción B: descargar el ZIP

1. Entra a https://github.com/adrianachinchayhuar-dev/nexora.
2. Pulsa el botón verde **Code** → **Download ZIP**.
3. Haz clic derecho en el ZIP → **Extraer todo…** y elige `C:\NEXORA`. Si la carpeta resultante se llama `nexora-main`, renómbrala a `nexora`.

### Cómo abrir PowerShell directamente en la carpeta

Abre el **Explorador de archivos**, entra a `C:\NEXORA\nexora`, haz clic en la **barra de dirección** (arriba), escribe `powershell` y pulsa **Enter**. Se abre una ventana ya ubicada en esa carpeta.

> **Consejo:** evita carpetas dentro de OneDrive o con tildes y espacios (por ejemplo "Mis documentos"). `C:\NEXORA` es ideal.

---

## 4. Encender la base de datos

1. Abre **Docker Desktop** y espera a que abajo a la izquierda diga **"Engine running"**.
2. En PowerShell, dentro de `C:\NEXORA\nexora`, ejecuta:

```powershell
docker compose up -d
```

La primera vez descarga la imagen `postgres:16` (puede tardar unos minutos). Al final debe verse algo parecido a:

```text
 ✔ Container nexora-postgres  Started
```

3. Comprueba que está encendida:

```powershell
docker ps
```

Debe aparecer una fila con `nexora-postgres` y, en la columna STATUS, algo como **`Up 10 seconds`** (y el puerto `0.0.0.0:5432->5432/tcp`).

> La base se llama `nexora`, con usuario `nexora` y contraseña `nexora`. El backend ya viene configurado con esos datos: **no tienes que cambiar nada**.

---

## 5. Encender el backend

El backend necesita **Java 21** y que la base de datos (paso 4) esté encendida. Elige **uno** de los dos caminos.

### Camino A: con IntelliJ IDEA (recomendado)

1. Abre **IntelliJ IDEA** → **Open** → elige la carpeta **`C:\NEXORA\nexora\backend`** (la carpeta `backend`, no la raíz) → **OK**. Si pregunta *"Trust Project"*, pulsa **Trust Project**.
2. Espera a que Maven descargue las librerías. Verás una barra de progreso abajo a la derecha ("Resolving dependencies…"). La primera vez puede tardar varios minutos; espera a que termine.
3. Elige el **JDK 21**: menú **File → Project Structure… → Project**. En **SDK** elige **temurin-21** (si no aparece: *Add SDK → Download JDK*, versión **21**, vendor **Eclipse Temurin**). Pulsa **OK**.
4. En el panel de la izquierda abre `src/main/java/pe/nexora` y haz doble clic en el archivo **`NexoraApplication`**.
5. Pulsa el **triángulo verde** que aparece al lado de `public class NexoraApplication` → **Run 'NexoraApplication…'**.
6. Mira la ventana **Run** (abajo). El backend está listo cuando aparecen estas líneas:

```text
Datos de prueba cargados. Bodeguero: ana@nexora.pe / nexora123
Started NexoraApplication in 8.4 seconds
```

(El número de segundos puede cambiar. "Datos de prueba cargados" solo aparece la **primera vez**, cuando la base está vacía.)

### Camino B: con la consola y Maven

Requiere tener **Maven** instalado (ver tabla del paso 2). Comprueba con `mvn -v`: debe mostrar `Apache Maven 3.9…` y `Java version: 21…`.

```powershell
cd C:\NEXORA\nexora\backend
mvn spring-boot:run
```

La primera vez descarga librerías (unos minutos). Está listo cuando aparece `Started NexoraApplication`. **No cierres esa ventana**: si la cierras, el backend se apaga.

### Comprobar que el backend funciona

Abre en el navegador: **http://localhost:8080/api/salud**

Debe verse:

```json
{"estado":"ok"}
```

### Qué pasa por dentro (para tu tranquilidad)

- **Flyway** crea todas las tablas de la base de datos automáticamente al arrancar. No tienes que ejecutar ningún script.
- Con **`NEXORA_DEMO=true`** (es el valor **por defecto**), si la base está vacía se cargan **datos de prueba** (una bodega, un proveedor, compras de ejemplo). Para una instalación real, se usa `NEXORA_DEMO=false`.

---

## 6. Encender el frontend

Abre **otra** ventana de PowerShell (deja el backend corriendo en la primera):

```powershell
cd C:\NEXORA\nexora\frontend
npm install
npm run dev
```

- `npm install` **solo hace falta la primera vez** (descarga las librerías; tarda 1–3 minutos).
- `npm run dev` enciende el frontend. Debe aparecer algo parecido a:

```text
  VITE v5.4.11  ready in 600 ms

  ➜  Local:   http://localhost:5173/
```

Abre en el navegador: **http://localhost:5173**. Verás la pantalla de inicio de sesión de NEXORA.

> **No cierres** esta ventana mientras uses la aplicación.

---

## 7. Cómo ingresar a la aplicación

### Cuentas de prueba

| Perfil | Dirección | Correo | Contraseña |
|---|---|---|---|
| **Bodeguero** (Bodega Rosita) | http://localhost:5173/ingresar | `ana@nexora.pe` | `nexora123` |
| **Proveedor** (Distribuidora Andina) | http://localhost:5173/proveedor/ingresar | `andina@nexora.pe` | `proveedor123` |

**Consejo:** abre el bodeguero y el proveedor en **dos ventanas del navegador** a la vez (o una normal y una privada/incógnito). Así ves cómo lo que hace uno aparece en la otra.

### El interruptor `VITE_MODO_DEMO`

En el archivo **`frontend\.env.development`** hay una línea:

```text
VITE_MODO_DEMO=false
```

| Valor | Qué cambia en la pantalla |
|---|---|
| `false` (por defecto en el proyecto) | La app se ve como en producción: **no** aparece el botón *«Entrar con datos de prueba»* ni la insignia *«Datos de prueba»*. Ingresas escribiendo el correo y la contraseña de la tabla. |
| `true` | Aparece el botón **«Entrar con datos de prueba»** (un clic y entras), la insignia **«Datos de prueba»** y, para el proveedor, la página **Datos de prueba** con el botón **Restablecer**. |

En ambos casos la app usa el backend y la base de datos reales.

**Cómo cambiarlo:**

1. Abre `frontend\.env.development` con el Bloc de notas (o VS Code).
2. Cambia `false` por `true` (o al revés) y guarda.
3. En la ventana del frontend pulsa **Ctrl + C** (confirma con `S` si pregunta), y vuelve a ejecutar `npm run dev`. **Es obligatorio reiniciar:** el cambio no se aplica solo.

### Restablecer los datos de prueba

Si ya usaste mucho la app y quieres volver al estado inicial:

- **Forma 1 (con pantalla):** pon `VITE_MODO_DEMO=true`, reinicia el frontend, entra como **proveedor** → **Datos de prueba** → **Restablecer datos de prueba**. Las fechas se recalculan a partir de hoy. (Requiere `NEXORA_DEMO=true` en el backend, que es el valor por defecto.)
- **Forma 2 (empezar de cero):** apaga el backend y ejecuta `docker compose down -v` y luego `docker compose up -d` (ver el problema *"Quiero empezar de cero"* en la sección 11). Borra **todo** y, al volver a encender el backend, se cargan los datos de prueba otra vez.

---

## 8. Usar otro puerto para el backend

Si el puerto **8080** lo usa otro programa, puedes encender el backend en otro, por ejemplo el **8081**. Hay que avisarle a **los dos**: al backend y al frontend.

### Con PowerShell

**Ventana del backend:**

```powershell
cd C:\NEXORA\nexora\backend
$env:SERVER_PORT = "8081"
mvn spring-boot:run
```

**Ventana del frontend** (le indicamos dónde está el backend con `VITE_API_URL`):

```powershell
cd C:\NEXORA\nexora\frontend
$env:VITE_API_URL = "http://localhost:8081"
npm run dev
```

> La variable `VITE_API_URL` la lee `vite.config.ts` **al encender** el frontend. Si no la defines, el frontend busca el backend en `http://localhost:8080`. Las variables con `$env:` valen **solo para esa ventana**; al cerrarla se olvidan.

Comprueba: http://localhost:8081/api/salud debe mostrar `{"estado":"ok"}`.

### Con IntelliJ

1. Arriba a la derecha, junto al botón verde, abre el menú de ejecución → **Edit Configurations…**
2. Elige **NexoraApplication**.
3. Pulsa **Modify options** → **Environment variables**.
4. En el campo **Environment variables** escribe `SERVER_PORT=8081` y pulsa **OK**.
5. Ejecuta de nuevo. (El frontend se enciende por PowerShell, con `VITE_API_URL` como se mostró arriba.)

---

## 9. Correo para «¿Olvidaste tu contraseña?» (opcional)

Esta parte es **opcional**. Para usar y presentar la aplicación **no hace falta**.

- **Sin configurar nada:** al pedir un código de recuperación, el código **aparece en la consola del backend** (ventana *Run* de IntelliJ o la ventana de Maven), en una línea como:
  `[Modo desarrollo: sin servidor de correo] Código de recuperación para ana@nexora.pe: 123456`
- **Para que el código llegue al correo real**, configura Gmail así:

### 9.1 Crear una contraseña de aplicación de Gmail

1. Entra a tu cuenta de Google → **Seguridad** (https://myaccount.google.com/security).
2. Activa la **Verificación en dos pasos** (es obligatoria para el siguiente paso).
3. Busca **"Contraseñas de aplicaciones"** (https://myaccount.google.com/apppasswords), escribe un nombre como `NEXORA` y pulsa **Crear**.
4. Google muestra una clave de **16 letras**. **Cópiala sin espacios** (solo se muestra una vez).

### 9.2 Pasar los datos al backend

| Variable | Valor |
|---|---|
| `MAIL_HOST` | `smtp.gmail.com` |
| `MAIL_PORT` | `587` |
| `MAIL_USER` | tu correo de Gmail, por ejemplo `tucorreo@gmail.com` |
| `MAIL_PASSWORD` | la contraseña de aplicación de 16 letras (sin espacios) |
| `MAIL_FROM` | opcional; por ejemplo `NEXORA <tucorreo@gmail.com>` |

**En IntelliJ:** *Edit Configurations… → NexoraApplication → Modify options → Environment variables*, y escribe separando con punto y coma:

```text
MAIL_HOST=smtp.gmail.com;MAIL_PORT=587;MAIL_USER=tucorreo@gmail.com;MAIL_PASSWORD=abcdefghijklmnop;MAIL_FROM=NEXORA <tucorreo@gmail.com>
```

**En PowerShell** (solo para esa ventana):

```powershell
cd C:\NEXORA\nexora\backend
$env:MAIL_HOST = "smtp.gmail.com"
$env:MAIL_PORT = "587"
$env:MAIL_USER = "tucorreo@gmail.com"
$env:MAIL_PASSWORD = "abcdefghijklmnop"
mvn spring-boot:run
```

Reinicia el backend y prueba *«¿Olvidaste tu contraseña?»* con un correo registrado.

> ⚠️ **Advertencia de seguridad:** **nunca** subas estas claves a GitHub ni las escribas dentro de archivos del proyecto (`application.properties`, `README`, etc.). Úsalas **solo** como variables de entorno, como se muestra arriba. Si una clave se filtra, bórrala en Google y crea otra.

---

## 10. Apagar todo y volver a encenderlo otro día

### Apagar

1. **Frontend:** en su ventana pulsa **Ctrl + C**.
2. **Backend:** en IntelliJ pulsa el cuadrado rojo **Stop**; si lo encendiste por consola, pulsa **Ctrl + C** en su ventana.
3. **Base de datos (opcional):** puedes dejarla encendida, o apagarla con:

```powershell
cd C:\NEXORA\nexora
docker compose stop
```

**Tus datos se conservan**: viven en un "volumen" de Docker y no se borran al apagar.

### Volver a encender (siempre en este orden)

| Orden | Qué hacer | Comando / acción |
|---|---|---|
| 1 | Abrir **Docker Desktop** y esperar **"Engine running"** | — |
| 2 | Encender la base de datos | `cd C:\NEXORA\nexora` y luego `docker compose up -d` |
| 3 | Encender el **backend** | IntelliJ → Run `NexoraApplication` (o `mvn spring-boot:run` en `backend`) |
| 4 | Encender el **frontend** | `cd C:\NEXORA\nexora\frontend` y luego `npm run dev` |
| 5 | Abrir el navegador | http://localhost:5173 |

(No repitas `npm install` ni vuelvas a instalar nada: solo hace falta la primera vez.)

---

## 11. Problemas frecuentes

| Síntoma | Causa | Solución |
|---|---|---|
| `docker : error during connect…` o `Cannot connect to the Docker daemon` | Docker Desktop está apagado | Abre **Docker Desktop**, espera **"Engine running"** y repite `docker compose up -d`. |
| `Bind for 0.0.0.0:5432 failed: port is already allocated` | El puerto **5432** lo usa otro PostgreSQL instalado en tu PC | Apaga ese servicio (Windows: tecla Windows → **Servicios** → busca *postgresql* → clic derecho → **Detener**) y repite `docker compose up -d`. |
| `Port 8080 was already in use` (backend no arranca) | Otro programa usa el puerto **8080** | Averigua cuál: `netstat -ano \| findstr :8080`, ciérralo (`taskkill /PID <número> /F`), o usa otro puerto (sección 8). |
| `Port 5173 is already in use` o el frontend se abre en **5174** | Hay otro frontend abierto (una ventana anterior) | Cierra la ventana vieja de `npm run dev` (Ctrl + C) y vuelve a ejecutar. Si el frontend elige otro puerto, la app puede dar error de acceso: usa siempre el 5173. |
| `Connection refused` al iniciar el backend | La base de datos no está encendida | Abre Docker Desktop y ejecuta `docker compose up -d`. Comprueba con `docker ps`. |
| En la pantalla del frontend: `ECONNREFUSED` o *"proxy error"* en su ventana; la app dice que no hay conexión | El backend está apagado, todavía arrancando, o está en otro puerto | Enciende el backend (paso 5) y espera `Started NexoraApplication`. Si usaste otro puerto, define `VITE_API_URL` (sección 8). |
| `error: release version 21 not supported` o `Unsupported class file major version` | Maven/IntelliJ usan un Java **distinto de 21** | En IntelliJ: *File → Project Structure → SDK = 21*. En consola: `$env:JAVA_HOME = "C:\Program Files\Eclipse Adoptium\jdk-21.0.5.11-hotspot"` (ajusta el nombre a tu carpeta) y repite. Comprueba con `java -version`. |
| `npm : El término 'npm' no se reconoce…` | Node.js no está instalado o PowerShell no se reinició | Instala Node.js LTS (sección 2.3), **cierra y vuelve a abrir** PowerShell y prueba `node -v`. |
| `npm.ps1 no se puede cargar porque la ejecución de scripts está deshabilitada` | PowerShell bloquea scripts | Ejecuta `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, responde `S` y vuelve a intentar. |
| `Demasiados intentos fallidos. Espera 15 minutos…` al iniciar sesión | Se escribió mal la contraseña 5 veces | Espera los minutos indicados, o recupera tu contraseña, o reinicia el backend (el contador se borra al apagarlo). |
| El código de recuperación no llega al correo | No hay correo configurado, o pasó el límite (3 códigos por hora) o el código ya venció (15 minutos) | Sin configuración, **mira la consola del backend**: ahí aparece el código. Para recibirlo por correo, revisa la sección 9 y la carpeta *Spam*. |
| Quiero empezar de cero (borrar todos los datos) | — | Apaga backend y frontend y ejecuta: `cd C:\NEXORA\nexora` → `docker compose down -v` → `docker compose up -d`. Luego enciende el backend: carga los datos de prueba otra vez. **Esto borra todo.** |

---

## 12. Lista final de comprobación

Marca cada punto cuando funcione:

- [ ] `git --version`, `java -version` (21), `node -v` y `docker --version` muestran versión
- [ ] Docker Desktop dice **"Engine running"**
- [ ] `docker ps` muestra **nexora-postgres** con estado **Up**
- [ ] El backend muestra `Started NexoraApplication` sin errores en rojo
- [ ] http://localhost:8080/api/salud muestra `{"estado":"ok"}`
- [ ] `npm run dev` muestra `Local: http://localhost:5173/`
- [ ] http://localhost:5173 muestra la pantalla de inicio de sesión de NEXORA
- [ ] Puedes ingresar como **bodeguero** (`ana@nexora.pe` / `nexora123`) y ver **Inicio**, **Mis pedidos** y **Compras cerca**
- [ ] Puedes ingresar como **proveedor** (`andina@nexora.pe` / `proveedor123`) en `/proveedor/ingresar` y ver sus compras
- [ ] Si apagas todo y lo vuelves a encender (sección 10), tus datos siguen ahí

---

## 13. Diferencias en macOS

Todo lo anterior vale igual en **macOS**, con estos cambios:

| Tema | En macOS |
|---|---|
| Ventana de comandos | **Terminal** (Cmd + Espacio → escribe `Terminal`) en vez de PowerShell |
| Carpeta del proyecto | `mkdir ~/NEXORA && cd ~/NEXORA && git clone https://github.com/adrianachinchayhuar-dev/nexora` (queda en `~/NEXORA/nexora`) |
| Docker Desktop | Descarga la versión para tu chip (**Apple Silicon** o **Intel**) en https://www.docker.com/products/docker-desktop, arrástralo a *Aplicaciones* y ábrelo hasta ver **"Engine running"** |
| JDK 21 | Instala **Temurin 21** (`.pkg`) desde https://adoptium.net, o con Homebrew: `brew install --cask temurin@21` |
| Git | Viene con las *Xcode Command Line Tools*: al ejecutar `git --version` macOS ofrece instalarlas. También puedes usar `brew install git` |
| Node.js | `.pkg` LTS desde https://nodejs.org, o `brew install node` |
| Variables de entorno | En vez de `$env:NOMBRE = "valor"` se escribe `export NOMBRE=valor` (solo vale para esa Terminal), por ejemplo `export SERVER_PORT=8081` |
| Java equivocado | `export JAVA_HOME=$(/usr/libexec/java_home -v 21)` |
| Puerto ocupado | `lsof -i :8080` para ver quién lo usa y `kill -9 <PID>` para cerrarlo |
| Script bloqueado | No existe ese problema en macOS |
| Maven (camino B) | `brew install maven` |

Los comandos de Docker, Maven y npm son idénticos (`docker compose up -d`, `mvn spring-boot:run`, `npm install`, `npm run dev`).
