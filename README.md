# NOVA BUSINESS SUITE 🚀

Sistema integral SaaS multi-empresa para la gestión de proyectos, ventas, inventario completo, facturación, cuentas por cobrar, pagos, costos directos, gastos mensuales, balance y reportes empresariales.

---

## 🛠️ Tecnologías Utilizadas

- **Frontend:** React 19 + TypeScript + Vite 8
- **Estilos:** Tailwind CSS v4
- **Base de Datos & Auth:** Firebase Firestore & Firebase Authentication
- **Iconografía:** Lucide React
- **Despliegue:** GitHub + Hostinger (incluye `public/.htaccess` para rutas SPA)

---

## 📦 Paso 1: Subir el Repositorio a GitHub

El repositorio ya está inicializado localmente y listo para subir (con `.gitignore` configurado para excluir `.env`, `node_modules`, `dist` y archivos `.zip`).

1. Crea un repositorio nuevo en [GitHub](https://github.com/new) (recomendado: **Privado**).
2. Ejecuta en la terminal dentro de esta carpeta:
   ```bash
   git remote add origin https://github.com/TU_USUARIO/TU_REPOSITORIO.git
   git branch -M main
   git push -u origin main
   ```

---

## 🌐 Paso 2: Desplegar en Hostinger (2 Opciones)

### Opción A: Conexión directa GitHub → Hostinger (Web App / Node.js o Git)
1. En tu panel de **Hostinger (hPanel)**, ve a **Sitios web** → selecciona tu dominio → **Despliegue / Git** (o **Web Apps / Node.js** si tu plan lo incluye).
2. Conecta tu cuenta de **GitHub** y selecciona este repositorio y la rama **`main`**.
3. Configura los parámetros de compilación:
   - **Framework:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory / Publish Directory:** `dist`
4. *(Opcional)* Agrega las variables de entorno de `.env.example` en el panel de Hostinger (el proyecto también incluye respaldo de configuración cliente en `firebase-applet-config.json`).
5. Haz clic en **Desplegar**. El archivo `public/.htaccess` se copiará automáticamente a `dist/.htaccess` para que todas las rutas (`/login`, `/register`, `/dashboard`, `/admin`) funcionen sin error 404.

### Opción B: Subida directa del Build Compilado (`dist/`) a `public_html`
1. Ejecuta localmente:
   ```bash
   npm run build
   ```
2. En **Hostinger hPanel** → **Administrador de archivos** → abre la carpeta `public_html` de tu dominio.
3. Sube **todo el contenido de la carpeta `dist/`** (asegurándote de incluir el archivo oculto `.htaccess`).

---

## 🔑 Paso 3: Autorizar tu Dominio en Firebase (¡OBLIGATORIO!)

Para que el inicio de sesión con Correo y Google funcione en tu dominio de Hostinger:

1. Ingresa a la [Consola de Firebase](https://console.firebase.google.com/) → proyecto **`neural-yew-pf4nj`**.
2. Ve a **Authentication** → **Configuración (Settings)** → **Dominios autorizados (Authorized domains)**.
3. Haz clic en **"Agregar un dominio"** y añade tu dominio (por ejemplo: `novasuite.com.co` y `www.novasuite.com.co` o `app.novasuite.com.co`).
4. Verifica que en **Firestore Database** → pestaña **Seguridad** estén publicadas las reglas del archivo `firestore.rules`.

---

## 💻 Desarrollo Local

```bash
# Instalar dependencias
npm install

# Iniciar servidor de desarrollo
npm run dev

# Verificar tipos TypeScript
npm run lint

# Compilar para producción (genera dist/ listo para Hostinger)
npm run build
```
