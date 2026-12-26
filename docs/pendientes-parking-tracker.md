# Parking Tracker — Qué falta

Contrasta `main` (`9a56273`, con el PR #73 fusionado) con la documentación del repositorio (PRD, SRS, Arquitectura, API, UI/UX), el estado de Supabase y las 91 tareas de ClickUp.

Revisado el 26 de diciembre de 2026. El detalle de la auditoría de noviembre está en [PENDIENTES.md](../PENDIENTES.md) y las decisiones por fase, en [PLAN.md](../PLAN.md).

## Estado general

- Los requisitos "Must" del PRD y del SRS están implementados, con las excepciones ya decididas de la sección 6.
- El CI de `main` está en verde: tipos, lint, pruebas unitarias, build, pgTAP y E2E en Chromium, Firefox, WebKit, Android e iOS (emulados).
- Staging tiene aplicadas todas las migraciones del repositorio.
- **Lo que falta es sobre todo el lanzamiento:** Producción está inactiva.

---

## 1. Antes de lanzar

| # | Pendiente | Qué hacer | Tarea ClickUp |
| --- | --- | --- | --- |
| 1.1 | **Producción inactiva** | No se puede reactivar porque la organización ya tiene el máximo de dos proyectos gratuitos activos (PLAN.md). Decidir: pausar otro proyecto o subir de plan. | E10.F3.T1 |
| 1.2 | **Migraciones de Producción** | Según la documentación se quedó en la `026`; faltarían las 30 posteriores. Al reactivarla, comprobar su historial, aplicar los mismos archivos que Staging y ejecutar `get_advisors` (seguridad y rendimiento). | E10.F3.T1 |
| 1.3 | **Rama `main` sin protección** | En GitHub, exigir antes de fusionar los 7 jobs del CI: app, pgTAP y los 5 E2E. | E1.F3.T1, define-stack PR 11 |
| 1.4 | Protección de contraseñas filtradas | Desactivada en Staging. Requiere plan Pro: decidirlo junto con 1.1. | E10.F2.T2 |
| 1.5 | Ajustes de Auth en Staging y Producción | Confirmar en el panel: verificación de correo, `secure_password_change`, política de contraseñas y límites de peticiones. | E10.F2.T2 |
| 1.6 | Variables en Vercel (sin comprobar) | `CRON_SECRET`; `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN` (sin ellas el límite se cuenta por instancia); `SENTRY_DSN` y `NEXT_PUBLIC_SENTRY_DSN`; `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` y `SENTRY_PROJECT` para los source maps. Activar Analytics y Speed Insights. | E1.F3.T2, E1.F3.T3 |
| 1.7 | Verificación en Producción | Correo de confirmación, Google OAuth, subida real a Cloudinary, cierre automático de salidas y `/api/health` desde Vercel. | E10.F3.T3 |
| 1.8 | Checklist de go-live | Pruebas de humo, monitoreo de 48 h y primeros grupos. | E10.F3.T3 |

---

## 2. Calidad y rendimiento

| Pendiente | Tarea ClickUp |
| --- | --- |
| **Lighthouse ≥ 90** en Performance y Accesibilidad en las pantallas principales (criterio de aceptación del SRS). | E10.F2.T3 |
| **LCP < 2,5 s y TTFB < 800 ms** (RNF-01): medir con Speed Insights tras desplegar. | E10.F2.T3 |
| Pasada manual en teléfonos reales, iOS y Android. El CI solo los emula. | E10.F2.T1 |
| E2E del escáner de facturas y de la galería de fotos. Hoy no hay ninguna. | E10.F2.T1 |

---

## 3. Seguridad

| Pendiente | Tarea ClickUp |
| --- | --- |
| Pasar la CSP a modo aplicado: `CSP_MODE=enforce` tras revisar los informes de `/api/csp-report`. Por defecto solo informa. | E10.F2.T2 |
| Límite de uso en las RPC sensibles de Supabase (`join_group_by_invite`, `cast_vote`, `create_*`). El del proxy no cubre las llamadas directas a PostgREST. | E10.F2.T2, issue #54 |
| MFA (TOTP) opcional para administradores de grupo. Fuera del MVP, por valorar. | issue #54 |

---

## 4. Detalles de producto

Ninguno bloquea el lanzamiento.

- **Facturas** ([DECISIONS.md](receipts/DECISIONS.md)): repartir la propina por importes personalizados, aceptar un PDF como entrada y dar enlaces a invitados sin cuenta.
- **Invitación:** la vista previa muestra una inicial en lugar de la imagen del grupo (E3.F2.T1).
- **PWA:** el manifest no declara `screenshots` (define-stack PR 7).

---

## 5. Repositorio y documentación

- Documento de responsables por módulo (define-stack PR 4).
- `CLAUDE.md` enlaza un plan de `.claude/plans/` que no está en el repositorio.
- `docs/05-API` describe una API REST `/api/v1` que no existe en el código; conviene marcarla como contrato futuro.
- Dependabot: #75 (`supabase`), #76 (`lint-staged`) y #80 (menores y parches) abiertos.

### ClickUp

Hay 73 tareas en _shipped_, 2 canceladas y 16 abiertas:

- **Hechas en la rama `claude/hopeful-lovelace-myogip`, se cierran al fusionarla (4, _in review_):** E8.F1.T2, E8.F3.T2, E9.F2.T1 y E10.F3.T2.
- **Falta una decisión (2):** E3.F2.T1 (aceptar la inicial o mostrar la imagen del grupo a quien tiene el código) y define-stack PR 4 (responsables por módulo).
- **Falta proteger `main` (3):** E1.F1.T3, E1.F3.T1 y define-stack PR 11.
- **Dependen de servicios externos o de pruebas manuales (7):** E1.F3.T2, E1.F3.T3, E10.F2.T1, E10.F2.T2, E10.F2.T3, E10.F3.T1 y E10.F3.T3.

---

## 6. Desviaciones del plan ya decididas

No son pendientes; conviene dejarlas anotadas en ClickUp para que nadie las reabra.

| Plan (ClickUp / documentos) | Implementado | Motivo |
| --- | --- | --- |
| Fotos en Supabase Storage con bucket y políticas (E9.F1.T1, define-stack PR 8) | Cloudinary con firma en el servidor | CLAUDE.md y `design.md` §7 |
| Compresión a 1920 px WebP + miniatura 400 px en un Web Worker | 1600 px en el navegador; Cloudinary genera las variantes | Cloudinary transforma en el servidor |
| Reordenar cronograma con arrastrar y soltar (E5.F1.T3) | Orden por hora | Nota RF-402 en API y UI/UX |
| Selector de moneda (RF-701) | Solo USD | Nota RF-701 en API y UI/UX |
| Paleta teal + Inter (E1.F4.T1) | Noche serena: lavanda, Manrope + Instrument Serif | `docs/design-system.md` |
| React Hook Form en los formularios | Server actions con `useActionState` y Zod en el servidor | Patrón de Next.js App Router |
| Gráfica con Recharts (E10.F1.T2) | Barras propias en CSS | Menos peso en el bundle |
| "Te invitaron a {grupo}" al compartir el enlace (E10.F3.T2) | "Te invitaron a un grupo en Parking Tracker" | Quien lee la vista previa no tiene sesión y el nombre del grupo es privado |
| 7 pestañas en la salida | 6: Info y Cronograma van juntas en Plan | Menos pestañas en móvil |

---

## 7. Después del lanzamiento

- Revisar los índices marcados "sin uso" tras un mes de datos en Producción.

## Orden recomendado

1. Proteger `main`.
2. Decidir el plan de Supabase, reactivar Producción, migrarla y revisar sus ajustes y variables.
3. Verificar Producción, medir Lighthouse y LCP, y probar en teléfonos reales.
4. Aplicar la CSP y añadir las E2E de facturas y galería.
5. Go-live con monitoreo de 48 h.
6. Cerrar las tareas de ClickUp y la documentación pendiente.

## Fuera del MVP (según el PRD)

Notificaciones push o por correo, recordatorios de eventos, reacciones y menciones en comentarios, álbum con detección de duplicados y API REST pública `/api/v1`.
