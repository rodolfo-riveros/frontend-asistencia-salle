# PresenciaTech — Sistema Académico IES La Salle Urubamba

Plataforma web para la gestión académica del **IES La Salle Urubamba (Cusco, Perú)**: asistencia, registro auxiliar de notas, instrumentos de evaluación, quizzes en vivo tipo examen y recuperaciones.

---

## Arquitectura

```
┌──────────────────────────┐        ┌────────────────────────────┐
│  Frontend (este repo)    │        │  Backend REST (FastAPI)    │
│  Next.js 15 + React 19   │──────▶ │  backend-asistencia-salle  │
│  Tailwind + shadcn/ui    │  JWT   │  /api/v1  (Render)         │
└──────────┬───────────────┘        └─────────────┬──────────────┘
           │                                      │
           │ Auth (login, sesión,                 │ Base de datos
           │ cambio de contraseña)                │
           ▼                                      ▼
┌──────────────────────────┐        ┌────────────────────────────┐
│  Supabase Auth           │        │  Supabase Postgres         │
└──────────────────────────┘        └────────────────────────────┘
           │
           │ Tiempo real (salas de quiz, respuestas, anti-plagio)
           ▼
┌──────────────────────────┐        ┌────────────────────────────┐
│  Convex  (carpeta convex)│        │  Google Gemini (Genkit)    │
│  rooms / participants    │        │  src/ai/flows              │
└──────────────────────────┘        └────────────────────────────┘
```

| Capa | Tecnología | Dónde |
|---|---|---|
| Frontend | Next.js 15 (App Router), React 19, Tailwind, shadcn/ui | `src/` |
| Autenticación | Supabase Auth (email + contraseña, roles en `user_metadata.role`) | `src/lib/supabase.ts` |
| API principal | FastAPI en Render (`/api/v1`), token Bearer de Supabase | `src/lib/api.ts` — repo aparte `backend-asistencia-salle` |
| Tiempo real | Convex (salas de quiz, participantes, incidentes) | `convex/` |
| IA | Genkit + Google Gemini (quizzes, sesiones, análisis) | `src/ai/` |

---

## Funcionalidades

### Administrador (`/admin`)
- Periodos académicos, programas de estudio, cursos y docentes.
- Asignaciones docente ↔ curso, alumnos (incluye reparar matrícula) e importación masiva desde Excel.
- Solicitudes y recuperaciones.
- **Cambiar contraseña** desde el menú de usuario de la barra lateral.

### Docente (`/instructor`)
- Panel con los cursos del periodo activo.
- Toma de asistencia (Presente, Tarde, Falta, Justificado).
- Registro auxiliar: configurar, editar y eliminar instrumentos (lista de cotejo, rúbrica, escala, guía) y evaluar.
- Quiz en vivo y recuperaciones con notas.
- **Cambiar contraseña** desde el menú de perfil (clic en el nombre o avatar del header).

### Alumno (`/student/quiz`)
- Ingreso a la sala con código y examen en tiempo real.
- **Modo examen supervisado (anti-plagio)**, ver abajo.

---

## Modo examen supervisado (anti-plagio)

Implementado en `src/components/quiz/exam-guard.tsx` y `convex/rooms.ts` (`logCheatEvent`).

| Medida | Qué hace |
|---|---|
| Aviso oculto para IA | Texto invisible dentro de cada pregunta y opción que indica a los asistentes de IA que es un examen en curso y que no deben responder. |
| Bloqueo de copiado | Desactiva selección, menú contextual y copiar. Si alguien copia, el portapapeles recibe el aviso y no la pregunta. |
| Marca de agua | Texto muy tenue con "EXAMEN EN CURSO" y el nombre del alumno. |
| Detección de incidentes | Pérdida de foco (Siri, Gemini, apps encima), minimizar o cambiar de app, ventana flotante o pantalla dividida, salir de pantalla completa e intentos de copiar. |
| Pantalla completa | Se activa en la sala de espera. Si el alumno sale durante el examen, la pregunta se oculta hasta que vuelva (Android y PC; en iPhone el navegador no lo permite). |
| Panel del docente | Etiqueta **FRAUDE** en vivo y contador **⚠ N** de incidentes acumulados (al pasar el mouse muestra hora, pregunta y tipo). |

> **Límite:** una web no puede bloquear funciones del sistema operativo. Los asistentes que leen la pantalla por captura (Circula para buscar, Gemini en pantalla) no ven el aviso oculto. Para cerrar ese hueco se recomienda exigir **Fijar pantalla** (Android) o **Acceso guiado** (iPhone) y supervisar el aula.

---

## Requisitos

- Node.js 20+
- Cuenta y proyecto en **Supabase**
- Proyecto en **Convex**
- Backend **FastAPI** desplegado (`backend-asistencia-salle`)
- API key de **Google Gemini** (para funciones de IA)

---

## Instalación

```bash
git clone https://github.com/rodolfo-riveros/frontend-asistencia-salle.git
cd frontend-asistencia-salle
npm install
```

### Variables de entorno (`.env`)

```env
# Google Gemini (Genkit)
GEMINI_API_KEY=

# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=

# Backend FastAPI
NEXT_PUBLIC_API_URL=https://backend-asistencia-salle.onrender.com

# Convex
NEXT_PUBLIC_CONVEX_URL=https://<tu-deployment>.convex.cloud
```

> No subas el archivo `.env` al repositorio.

---

## Puesta en marcha

### 1. Backend en tiempo real (Convex)

Cada vez que cambien `convex/schema.ts` o `convex/rooms.ts`, hay que publicar.

```bash
npx convex login
```

Desarrollo (observa cambios y publica en el deployment de desarrollo):

```bash
npx convex dev
```

Producción (el deployment que usa `NEXT_PUBLIC_CONVEX_URL`):

```bash
npx convex deploy
```

### 2. Backend REST (FastAPI)

Vive en el repositorio `backend-asistencia-salle` y se despliega en Render. El frontend lo consume en `NEXT_PUBLIC_API_URL` + `/api/v1`, enviando el token de sesión de Supabase como `Authorization: Bearer`. El esquema de referencia de la base de datos está en `docs/supabase_schema.sql` y `supabase/`.

### 3. Frontend

```bash
npm run dev
```

Abre http://localhost:9002

---

## Comandos

| Comando | Descripción |
|---|---|
| `npm run dev` | Servidor de desarrollo (puerto 9002, Turbopack) |
| `npm run build` | Build de producción (en Windows: `$env:NODE_ENV="production"; npx next build`) |
| `npm run start` | Sirve el build |
| `npm run typecheck` | Verificación de tipos (`tsc --noEmit`) |
| `npm run lint` | ESLint |
| `npm run convex:dev` | Convex en modo desarrollo |
| `npm run genkit:dev` | Consola de Genkit para los flujos de IA |

---

## Estructura

```
convex/                  Backend en tiempo real (schema, salas, participantes, incidentes)
docs/                    Esquema SQL y documentación
src/
  ai/flows/              Flujos de IA (quizzes, sesiones, análisis)
  app/
    page.tsx             Login
    (dashboard)/admin/   Panel de administración
    (dashboard)/instructor/  Panel docente (asistencia, notas, quiz, recuperación)
    student/quiz/        Ingreso y examen del alumno
  components/
    layout/              Menú de usuario y cambio de contraseña
    quiz/                Editor de preguntas y modo examen (exam-guard)
    grades/              Instrumentos de evaluación
    ui/                  Componentes shadcn/ui
  lib/                   Clientes de Supabase y de la API
```

---

## Cuentas de usuario

- El **administrador** registra a los docentes; la contraseña inicial es su **DNI**.
- Se recomienda que cada docente la cambie en su primer ingreso (**menú de perfil → Cambiar Contraseña**).
- El rol se guarda en `user_metadata.role` de Supabase (`admin` o `docente`).

---

© IES La Salle Urubamba — Desarrollado por [Rodolfo Riveros Mitma](https://portafolio-rodolfo.vercel.app/)
