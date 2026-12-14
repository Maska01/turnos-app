# Turnos

App de Android para llenar la hoja semanal de **Turnos disponibles** y compartirla en WhatsApp. Funciona sin internet y sin cuentas.

## Instalar en el celular
1. Ve a **Releases** de este repositorio y descarga `Turnos.apk` del más reciente.
2. Mándalo por WhatsApp o pásalo al celular y ábrelo.
3. Android pedirá permitir "instalar apps de origen desconocido" para WhatsApp o Archivos: acéptalo y dale **Instalar**.

## Uso
- Escribe las horas de cada día (`10:00 11:05 12:10`, o `1715`) y toca **Agregar**.
- Toca una hora para tacharla cuando se ocupe. La × la quita. **Descanso** marca el día libre.
- **Guardar como semana base** guarda los horarios de siempre; **Cargar mi semana base** los trae cada semana, todo libre.
- **Compartir imagen** abre WhatsApp, Galería, etc.

## Para la futura API / bot
Los datos de la semana son un JSON (sección "Datos para el bot"):

```json
{ "version": 1, "semana": null,
  "dias": [ { "dia": "LUN", "descanso": false, "turnos": [ { "hora": "17:00", "ocupado": true } ] } ] }
```

`renderSheet(data, plantilla)` en `src/main.js` dibuja la imagen a partir de ese JSON (plantilla 900×1600, recuadros en `BOX`), y puede correr en un servidor con `@napi-rs/canvas`.

## Desarrollo
- `src/` es la app web; `npm run build` la arma en `www/`.
- `npx cap sync android` copia a `android/` (Capacitor 9, requiere Node 24).
- Cada push a `main` compila el APK con GitHub Actions y lo publica en Releases.
