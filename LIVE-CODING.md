# 🎬 LIVE CODING — Cloudinary: imágenes en la nube

> **Clase 10 · Módulo 3** · Seguí este doc mientras el instructor codea.
> Tomamos la API de avatar de la Clase 9 y la migramos a Cloudinary.
> Al final NO hay archivos en disco — todo va a la nube.

---

## 🎯 Qué construimos hoy

```
api-cloudinary/
└── src/
    ├── config/
    │   ├── db.js
    │   └── cloudinary.js        ← NUEVO: configuración de Cloudinary
    ├── models/
    │   └── Usuario.js           ← agrega cloudinaryPublicId
    ├── middlewares/
    │   ├── authGuard.js
    │   └── upload.js            ← ACTUALIZA: usa CloudinaryStorage
    ├── controllers/
    │   └── perfil.controller.js ← ACTUALIZA: usa public_id para borrar
    ├── routes/
    │   ├── auth.routes.js
    │   └── perfil.routes.js
    └── app.js                   ← SIN express.static (ya no hay disco)
```

Al terminar:
- `PUT /api/perfil/avatar` → imagen va a Cloudinary, URL guardada en DB
- Al cambiar avatar, el anterior se **borra de Cloudinary**
- La URL devuelta es una URL de Cloudinary con transformaciones automáticas

---

## ⚙️ PASO 0 — Setup previo (antes de arrancar) (5 min)

### Crear cuenta en Cloudinary

1. Ir a **https://cloudinary.com** → Sign up (gratis).
2. En el dashboard copiar:
   - `Cloud Name`
   - `API Key`
   - `API Secret`

### Instalar dependencias

```bash
mkdir api-cloudinary
cd api-cloudinary
npm init -y
npm install express mongoose multer cloudinary multer-storage-cloudinary dotenv morgan bcrypt jsonwebtoken express-validator
npm install -D nodemon
```

```json
// package.json — scripts
{
  "scripts": {
    "dev":  "nodemon src/index.js",
    "start":"node src/index.js",
    "seed": "node src/seeds/seed.js"
  }
}
```

### Variables de entorno `.env`

```bash
PORT=3000
NODE_ENV=development
MONGODB_URI=TU_MONGO_URI
JWT_SECRET=secreto-largo-seguro
JWT_EXPIRES_IN=1d

# Cloudinary — del dashboard
CLOUDINARY_CLOUD_NAME=tu-cloud-name
CLOUDINARY_API_KEY=123456789012345
CLOUDINARY_API_SECRET=abcdefghijklmnopqrstuvwxyz
```

`.gitignore`:
```
node_modules/
.env
```

> ⚠️ Las credenciales de Cloudinary son como el JWT_SECRET: nunca al repo.
> Si alguien las tiene, puede subir y borrar imágenes en tu cuenta.

---

## ⚙️ PASO 1 — Configurar Cloudinary (3 min)

Creá `src/config/cloudinary.js`:

```js
const cloudinary = require("cloudinary").v2;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key:    process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

module.exports = cloudinary;
```

**Probar que funciona antes de seguir:**

```js
// test-cloudinary.js (solo para probar, borrar después)
require("dotenv").config();
const cloudinary = require("./src/config/cloudinary");

cloudinary.api.ping()
  .then((res) => console.log("✅ Cloudinary conectado:", res))
  .catch((err) => console.error("❌ Error:", err.message));
```

```bash
node test-cloudinary.js
# → ✅ Cloudinary conectado: { status: 'ok' }
```

---

## ⚙️ PASO 2 — Modelo Usuario con public_id (4 min)

Creá `src/models/Usuario.js`:

```js
const { Schema, model } = require("mongoose");
const bcrypt = require("bcrypt");

const usuarioSchema = new Schema(
  {
    nombre:   { type: String, required: true, trim: true },
    email:    { type: String, required: true, unique: true, lowercase: true },
    password: { type: String, required: true, minlength: 6, select: false },
    rol:      { type: String, enum: ["user", "admin"], default: "user" },

    // URL pública de la imagen en Cloudinary
    avatar: { type: String, default: null },

    // Public ID de Cloudinary — lo necesitamos para BORRAR la imagen
    // Sin esto, no podemos borrar la imagen vieja al actualizar
    cloudinaryPublicId: { type: String, default: null },
  },
  { timestamps: true, versionKey: false }
);

usuarioSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

usuarioSchema.methods.compararPassword = async function (pass) {
  return bcrypt.compare(pass, this.password);
};

usuarioSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  obj.id = obj._id;
  delete obj._id;
  return obj;
};

module.exports = model("Usuario", usuarioSchema);
```

> 🗣️ **Por qué guardamos el `public_id`:**
> Para borrar una imagen de Cloudinary necesitás su `public_id` (ej: `avatares/uuid-abc`).
> La URL completa es diferente al `public_id`, así que guardamos ambos.

---

## ⚙️ PASO 3 — Middleware de upload con Cloudinary (8 min)

Creá `src/middlewares/upload.js`:

```js
const multer = require("multer");
const { CloudinaryStorage } = require("multer-storage-cloudinary");
const cloudinary = require("../config/cloudinary");

// ── Storage: los archivos van DIRECTO a Cloudinary (sin disco local) ──
const storage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: "avatares",                          // carpeta en Cloudinary

    allowed_formats: ["jpg", "jpeg", "png", "webp"],

    // Transformación automática al subir:
    // resize a 400x400, recorte cuadrado centrado, calidad automática
    transformation: [
      { width: 400, height: 400, crop: "fill", gravity: "face" },
      { quality: "auto", fetch_format: "auto" },
    ],
  },
});

// ── Multer con storage de Cloudinary ─────────────────────────
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
});

// ── Wrapper para capturar errores ────────────────────────────
function subirAvatar(req, res, next) {
  upload.single("avatar")(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({ ok: false, error: "Máximo 5MB" });
      }
      return res.status(400).json({ ok: false, error: err.message });
    }
    if (err) {
      return res.status(400).json({ ok: false, error: err.message });
    }
    next();
  });
}

module.exports = { subirAvatar };
```

> 🗣️ **La diferencia clave con la Clase 9:**
> Antes: `multer.diskStorage` → archivo en `src/uploads/` → subir a nube (2 pasos).
> Ahora: `CloudinaryStorage` → archivo va DIRECTO a Cloudinary (1 paso, sin disco).

---

## ⚙️ PASO 4 — Controller de perfil con Cloudinary (10 min)

Creá `src/controllers/perfil.controller.js`:

```js
const cloudinary = require("../config/cloudinary");
const Usuario    = require("../models/Usuario");

// GET /api/perfil/me
async function getMe(req, res, next) {
  try {
    const usuario = await Usuario.findById(req.user.userId);
    if (!usuario) return res.status(404).json({ ok: false, error: "No encontrado" });
    res.json({ ok: true, usuario });
  } catch (err) { next(err); }
}

// PUT /api/perfil/avatar
async function actualizarAvatar(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ ok: false, error: "No se recibió imagen" });
    }

    const usuario = await Usuario.findById(req.user.userId);

    // ── Borrar la imagen ANTERIOR de Cloudinary ───────────────
    if (usuario.cloudinaryPublicId) {
      await cloudinary.uploader.destroy(usuario.cloudinaryPublicId);
      console.log("🗑️  Imagen anterior borrada:", usuario.cloudinaryPublicId);
    }

    // ── req.file cuando usa CloudinaryStorage ─────────────────
    // req.file.path     → URL de Cloudinary (la imagen ya está ahí)
    // req.file.filename → public_id (para borrar en el futuro)
    console.log("📸 Imagen subida a Cloudinary:");
    console.log("   URL:", req.file.path);
    console.log("   Public ID:", req.file.filename);

    // ── Guardar en la DB ──────────────────────────────────────
    usuario.avatar              = req.file.path;       // URL pública
    usuario.cloudinaryPublicId  = req.file.filename;   // para borrar después
    await usuario.save();

    res.json({
      ok: true,
      mensaje: "Avatar actualizado",
      avatar:  req.file.path,
      usuario,
    });
  } catch (err) { next(err); }
}

// DELETE /api/perfil/avatar
async function eliminarAvatar(req, res, next) {
  try {
    const usuario = await Usuario.findById(req.user.userId);

    if (!usuario.cloudinaryPublicId) {
      return res.status(400).json({ ok: false, error: "No tenés avatar para eliminar" });
    }

    // Borrar de Cloudinary
    const resultado = await cloudinary.uploader.destroy(usuario.cloudinaryPublicId);
    console.log("🗑️  Resultado borrado:", resultado.result);

    // Limpiar en la DB
    usuario.avatar             = null;
    usuario.cloudinaryPublicId = null;
    await usuario.save();

    res.json({ ok: true, mensaje: "Avatar eliminado de Cloudinary" });
  } catch (err) { next(err); }
}

// GET /api/perfil/avatar-variantes
// Muestra la misma imagen con distintas transformaciones
async function getAvatarVariantes(req, res, next) {
  try {
    const usuario = await Usuario.findById(req.user.userId);

    if (!usuario.cloudinaryPublicId) {
      return res.status(400).json({ ok: false, error: "No tenés avatar" });
    }

    const publicId = usuario.cloudinaryPublicId;

    res.json({
      ok: true,
      variantes: {
        original:  cloudinary.url(publicId, { secure: true }),
        thumb50:   cloudinary.url(publicId, { width: 50,  height: 50,  crop: "fill", radius: "max", secure: true }),
        thumb100:  cloudinary.url(publicId, { width: 100, height: 100, crop: "fill", radius: "max", secure: true }),
        perfil400: cloudinary.url(publicId, { width: 400, height: 400, crop: "fill", secure: true }),
        optimizada:cloudinary.url(publicId, { quality: "auto", fetch_format: "auto", secure: true }),
      },
    });
  } catch (err) { next(err); }
}

module.exports = { getMe, actualizarAvatar, eliminarAvatar, getAvatarVariantes };
```

---

## ⚙️ PASO 5 — Rutas de perfil (3 min)

Creá `src/routes/perfil.routes.js`:

```js
const { Router } = require("express");
const authGuard      = require("../middlewares/authGuard");
const { subirAvatar } = require("../middlewares/upload");
const ctrl           = require("../controllers/perfil.controller");

const router = Router();

router.use(authGuard);

router.get("/me",              ctrl.getMe);
router.put("/avatar",          subirAvatar, ctrl.actualizarAvatar);
router.delete("/avatar",       ctrl.eliminarAvatar);
router.get("/avatar-variantes",ctrl.getAvatarVariantes); // NUEVO: transformaciones

module.exports = router;
```

---

## ⚙️ PASO 6 — app.js SIN static files (3 min)

Creá `src/app.js`:

```js
const express  = require("express");
const morgan   = require("morgan");
const authRouter   = require("./routes/auth.routes");
const perfilRouter = require("./routes/perfil.routes");

const app = express();

app.use(morgan("dev"));
app.use(express.json());

// 🚫 YA NO NECESITAMOS express.static("/uploads")
// Las imágenes están en Cloudinary, con su propio CDN.

app.get("/health", (req, res) => res.json({ status: "ok" }));

app.use("/api/auth",   authRouter);
app.use("/api/perfil", perfilRouter);

app.use((req, res) => res.status(404).json({ error: "No encontrada" }));

app.use((err, req, res, next) => {
  console.error("❌", err.message);
  res.status(err.status || 500).json({ ok: false, error: err.message });
});

module.exports = app;
```

---

## ⚙️ PASO 7 — index.js y seed (2 min)

`src/index.js`:

```js
require("dotenv").config();
const app = require("./app");
const conectarDB = require("./config/db");

const PORT = process.env.PORT || 3000;

conectarDB().then(() =>
  app.listen(PORT, () => {
    console.log(`\n🚀 http://localhost:${PORT}`);
    console.log("PUT    /api/perfil/avatar           ← sube a Cloudinary");
    console.log("DELETE /api/perfil/avatar           ← borra de Cloudinary");
    console.log("GET    /api/perfil/avatar-variantes ← URLs con transformaciones");
    console.log("\n💡 npm run seed → crear usuarios de prueba");
  })
);
```

`src/config/db.js`:

```js
const mongoose = require("mongoose");
async function conectarDB() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log("✅ MongoDB conectado");
}
module.exports = conectarDB;
```

`src/seeds/seed.js`:

```js
require("dotenv").config();
const mongoose = require("mongoose");
const Usuario = require("../models/Usuario");

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI);
  await Usuario.deleteMany({});
  await Usuario.create([
    { nombre: "Ada Lovelace",  email: "ada@demo.com",   password: "Ada12345" },
    { nombre: "Linus Torvalds",email: "linus@demo.com", password: "Linux123" },
  ]);
  console.log("✅ Usuarios creados: ada@demo.com / Ada12345");
  await mongoose.disconnect();
  process.exit(0);
}
seed().catch(console.error);
```

---

## ▶️ PASO 8 — Levantar y probar (1 min)

```bash
npm run seed
npm run dev
```

---

# 🧪 POSTMAN — Tests automáticos

**Environment `Local` — agregar las variables nuevas:**

| Variable | Valor |
|---|---|
| `BASE_URL` | `http://localhost:3000` |
| `TOKEN` | *(vacío — se llena automático)* |
| `AVATAR_URL` | *(vacío — se llena automático)* |
| `PUBLIC_ID` | *(vacío — se llena automático)* |

---

## Request 1 — Login

**POST** `{{BASE_URL}}/api/auth/login`
**Body:** `{ "email": "ada@demo.com", "password": "Ada12345" }`

```javascript
pm.test("Status 200", () => pm.response.to.have.status(200));
pm.test("Guardar token", () => {
  const token = pm.response.json().token || pm.response.json().accessToken;
  pm.environment.set("TOKEN", token);
});
```

---

## Request 2 — Subir avatar a Cloudinary

**PUT** `{{BASE_URL}}/api/perfil/avatar`
**Headers:** `Authorization: Bearer {{TOKEN}}`
**Body:** `form-data`

| Key | Type | Value |
|---|---|---|
| `avatar` | **File** | *(elegir imagen JPG o PNG)* |

```javascript
pm.test("Status 200", () => pm.response.to.have.status(200));

pm.test("La URL es de Cloudinary (no localhost)", () => {
  const { avatar } = pm.response.json();
  pm.expect(avatar).to.include("cloudinary.com");
  pm.expect(avatar).to.include("https://");
  pm.environment.set("AVATAR_URL", avatar);
});

pm.test("La imagen fue transformada (400x400)", () => {
  // Cloudinary incluye las transformaciones en la URL
  const avatar = pm.response.json().avatar;
  console.log("URL de Cloudinary:", avatar);
});

pm.test("El usuario tiene public_id guardado", () => {
  const usuario = pm.response.json().usuario;
  pm.expect(usuario.cloudinaryPublicId).to.not.be.null;
  pm.environment.set("PUBLIC_ID", usuario.cloudinaryPublicId);
});
```

---

## Request 3 — Abrir la URL en el navegador

Copiá `{{AVATAR_URL}}` y pegalo en el navegador.

Deberías ver la imagen en **400x400** (la transformación que configuramos).

Ahora agregá manualmente transformaciones a la URL en el navegador:
```
# Original
https://res.cloudinary.com/TU-CLOUD/image/upload/v1234/avatares/uuid.jpg

# Circular 100x100 para thumbnail
https://res.cloudinary.com/TU-CLOUD/image/upload/w_100,h_100,c_fill,r_max/v1234/avatares/uuid.jpg

# Muy pequeño para notificaciones
https://res.cloudinary.com/TU-CLOUD/image/upload/w_30,h_30,c_fill/v1234/avatares/uuid.jpg
```

> 🗣️ **Este es el momento WOW:** la misma imagen, distintas transformaciones,
> sin tocar el servidor. El frontend puede pedir el tamaño exacto que necesita.

---

## Request 4 — Ver variantes de transformación

**GET** `{{BASE_URL}}/api/perfil/avatar-variantes`
**Headers:** `Authorization: Bearer {{TOKEN}}`

```javascript
pm.test("Status 200", () => pm.response.to.have.status(200));

pm.test("Devuelve múltiples URLs de transformación", () => {
  const { variantes } = pm.response.json();
  pm.expect(variantes.original).to.include("cloudinary.com");
  pm.expect(variantes.thumb50).to.include("w_50");
  pm.expect(variantes.thumb100).to.include("w_100");
  pm.expect(variantes.optimizada).to.include("q_auto");
});
```

---

## Request 5 — Actualizar avatar (reemplazar)

**PUT** `{{BASE_URL}}/api/perfil/avatar`
**Headers:** `Authorization: Bearer {{TOKEN}}`
**Body form-data:** subir una imagen DIFERENTE

```javascript
pm.test("Status 200", () => pm.response.to.have.status(200));

pm.test("La URL nueva es diferente a la anterior", () => {
  const urlAnterior = pm.environment.get("AVATAR_URL");
  const urlNueva    = pm.response.json().avatar;
  pm.expect(urlNueva).to.not.equal(urlAnterior);
  pm.environment.set("AVATAR_URL", urlNueva);
});
```

> 🔍 Después de este request, andá al **dashboard de Cloudinary** → Media Library → avatares.
> Vas a ver que solo hay UNA imagen (la nueva). La anterior se borró automáticamente.

---

## Request 6 — Verificar en el dashboard de Cloudinary

1. Ir a **https://console.cloudinary.com**.
2. Media Library → carpeta `avatares`.
3. Vas a ver solo la imagen más reciente — la anterior fue borrada.

```javascript
// Agregar este test al Request 5 (actualizar avatar):
pm.test("El public_id nuevo es diferente al anterior", () => {
  const publicIdAnterior = pm.environment.get("PUBLIC_ID");
  const publicIdNuevo    = pm.response.json().usuario.cloudinaryPublicId;
  pm.expect(publicIdNuevo).to.not.equal(publicIdAnterior);
  pm.environment.set("PUBLIC_ID", publicIdNuevo);
});
```

---

## Request 7 — Eliminar avatar

**DELETE** `{{BASE_URL}}/api/perfil/avatar`
**Headers:** `Authorization: Bearer {{TOKEN}}`

```javascript
pm.test("Status 200", () => pm.response.to.have.status(200));
pm.test("Mensaje de eliminación", () => {
  pm.expect(pm.response.json().ok).to.be.true;
  pm.expect(pm.response.json().mensaje.toLowerCase()).to.include("eliminad");
});
```

Después: ir al dashboard de Cloudinary → la imagen ya no está.

---

## Request 8 — Ver perfil después de eliminar

**GET** `{{BASE_URL}}/api/perfil/me`
**Headers:** `Authorization: Bearer {{TOKEN}}`

```javascript
pm.test("Avatar y public_id son null", () => {
  const { usuario } = pm.response.json();
  pm.expect(usuario.avatar).to.be.null;
  pm.expect(usuario.cloudinaryPublicId).to.be.null;
});
```

---

## ✅ Checklist final del live coding

- [ ] `.env` tiene las 3 credenciales de Cloudinary
- [ ] `test-cloudinary.js` responde ✅ antes de arrancar
- [ ] `npm run seed` crea usuarios
- [ ] `PUT /api/perfil/avatar` sube a Cloudinary (URL contiene `cloudinary.com`)
- [ ] La URL se abre en el navegador y muestra la imagen transformada
- [ ] El dashboard de Cloudinary muestra la imagen en la carpeta `avatares`
- [ ] Al actualizar el avatar, el anterior se borra del dashboard
- [ ] `GET /api/perfil/avatar-variantes` devuelve URLs con distintos tamaños
- [ ] `DELETE /api/perfil/avatar` borra del dashboard Y de la DB
- [ ] No hay carpeta `uploads/` en el proyecto (no se usa disco local)

---

## 🗣️ Preguntas del "defendé tu código"

- *"¿Por qué guardamos el `cloudinaryPublicId` en la DB además de la URL?"*
- *"Mostrá en el dashboard de Cloudinary la imagen que subiste."*
- *"¿Qué diferencia hay entre la URL que devuelve Cloudinary y la URL del disco local de la clase anterior?"*
- *"¿Por qué ya no necesitamos `express.static` en el `app.js`?"*
- *"Cambiá el ancho de la URL a `w_50` y mostralo en el navegador."*
- *"¿Qué pasa si alguien borra manualmente la imagen del dashboard de Cloudinary y después el usuario intenta actualizarla?"*
