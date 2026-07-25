# ☁️ Clase 10 — Cloudinary: Storage en la nube

> **Módulo 3 · Backend con Node.js** · Miércoles 6 de agosto 2026
> Duración: 2 horas · Hoy las imágenes van a la nube, no al disco local.

---

## 🧒 La pregunta que abre la clase

> *"En la clase anterior guardamos imágenes en `src/uploads/`. ¿Qué pasa cuando deployás tu API en Render o Railway?"*

Pasa algo feo: **los archivos se pierden**. Los servidores en la nube son **efímeros** — se reinician, se recrean, no tienen estado persistente en disco.

Y hay más problemas con disco local:
- ¿Cómo sirvo la imagen si tengo 3 instancias del servidor?
- ¿Cómo hago resize automático para mobile vs desktop?
- ¿Cómo limito el ancho de banda que consume mi servidor?

La solución profesional: **guardar en la nube**. Cloudinary es el servicio más popular para imágenes en apps Node.js.

---

## 🎯 Objetivo de la clase

Al terminar tenés que poder:

1. Configurar **Cloudinary** con las credenciales de tu cuenta.
2. Subir imágenes **directo a Cloudinary** desde Node (sin guardar en disco).
3. Aplicar **transformaciones on-the-fly** (resize, crop, calidad).
4. **Borrar imágenes** de Cloudinary cuando el usuario las actualiza.
5. Migrar la API de avatar de disco local a Cloudinary.

---

## 🗂️ Estructura del repo

```
backend-clase-10/
├── README.md
├── LIVE-CODING.md               ← Guía para codear en vivo
├── EJERCICIOS.md
├── SOLUCIONES.md
├── tarea/TAREA.md
└── ejemplos/
    ├── 01-cloudinary-basico/    ← Subir y borrar sin Express
    ├── 02-transformaciones/     ← URLs con resize, crop, calidad
    └── 03-api-cloudinary/       ← API completa con Cloudinary
```

---

## ⏱️ Agenda (2 horas)

| Tiempo | Bloque | Dónde |
|---|---|---|
| 0:00 – 0:10 | **Modelo mental** — por qué la nube | README |
| 0:10 – 0:30 | **Cloudinary básico** — subir y borrar | `01-cloudinary-basico` |
| 0:30 – 0:50 | **Transformaciones** — resize on-the-fly | `02-transformaciones` |
| 0:50 – 1:00 | Pausa ☕ | |
| 1:00 – 1:50 | **Live coding** — migrar avatar a Cloudinary | `LIVE-CODING.md` |
| 1:50 – 2:00 | Cierre — ejercicios + tarea | |

---

# 📚 TEORÍA

## 1. Cloudinary vs disco local

| | Disco local | Cloudinary |
|---|---|---|
| **Persiste en deploy** | ❌ se pierde | ✅ siempre disponible |
| **Resize automático** | ❌ manual con sharp | ✅ en la URL |
| **CDN global** | ❌ mismo servidor | ✅ entrega desde el servidor más cercano |
| **Respaldo** | ❌ manual | ✅ automático |
| **Setup** | ✅ inmediato | 🔶 requiere cuenta (gratis) |

---

## 2. Setup de Cloudinary (cuenta gratis)

1. Ir a **https://cloudinary.com** → Sign up (gratis, 25GB).
2. En el dashboard ver las credenciales:
   - `Cloud Name`
   - `API Key`
   - `API Secret`
3. Guardar en `.env`:

```bash
CLOUDINARY_CLOUD_NAME=tu-cloud-name
CLOUDINARY_API_KEY=123456789012345
CLOUDINARY_API_SECRET=abcdefghijklmnopqrstuvwxyz
```

```bash
npm install cloudinary multer-storage-cloudinary
```

---

## 3. Configurar Cloudinary en Node

```js
// src/config/cloudinary.js
const cloudinary = require("cloudinary").v2;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key:    process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

module.exports = cloudinary;
```

---

## 4. Subir una imagen

```js
const cloudinary = require("./config/cloudinary");

// Subir desde una ruta local
const resultado = await cloudinary.uploader.upload("ruta/al/archivo.jpg", {
  folder: "avatares",       // carpeta en Cloudinary
  public_id: "mi-imagen",  // nombre (sin extensión)
});

console.log(resultado.secure_url);
// → https://res.cloudinary.com/tu-cloud/image/upload/v1234/avatares/mi-imagen.jpg

console.log(resultado.public_id);
// → avatares/mi-imagen  (necesitamos esto para borrar)
```

---

## 5. multer-storage-cloudinary — sin disco local

Con la clase anterior, Multer guardaba en disco y DESPUÉS subíamos a Cloudinary (dos pasos). Con `multer-storage-cloudinary` va directo a la nube:

```js
const { CloudinaryStorage } = require("multer-storage-cloudinary");
const cloudinary = require("./cloudinary");
const multer = require("multer");

const storage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder:         "avatares",
    allowed_formats:["jpg", "jpeg", "png", "webp"],
    transformation: [{ width: 400, height: 400, crop: "fill" }], // resize automático
  },
});

const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });
```

Lo que Multer pone en `req.file` cuando usa Cloudinary:

```js
{
  fieldname:    "avatar",
  originalname: "foto.jpg",
  mimetype:     "image/jpeg",
  path:         "https://res.cloudinary.com/...",   // ← URL de Cloudinary
  filename:     "avatares/a1b2c3d4",               // ← public_id para borrar
  size:         245632,
}
```

---

## 6. Transformaciones on-the-fly

La killer feature de Cloudinary: **modificar la imagen cambiando la URL**, sin procesar nada en el servidor.

```
URL original:
https://res.cloudinary.com/tu-cloud/image/upload/v1234/avatares/foto.jpg

Resize a 200x200:
https://res.cloudinary.com/tu-cloud/image/upload/w_200,h_200,c_fill/v1234/avatares/foto.jpg

Circular (para avatares):
https://res.cloudinary.com/tu-cloud/image/upload/w_200,h_200,c_fill,r_max/v1234/avatares/foto.jpg

Calidad automática (más liviano):
https://res.cloudinary.com/tu-cloud/image/upload/q_auto,f_auto/v1234/avatares/foto.jpg

Thumbnail pequeño:
https://res.cloudinary.com/tu-cloud/image/upload/w_50,h_50,c_thumb/v1234/avatares/foto.jpg
```

En Node:

```js
const url = cloudinary.url("avatares/foto", {
  width: 200, height: 200, crop: "fill", radius: "max",
  quality: "auto", fetch_format: "auto",
  secure: true,
});
```

---

## 7. Borrar una imagen de Cloudinary

```js
// Necesitás el public_id (no la URL completa)
await cloudinary.uploader.destroy("avatares/a1b2c3d4");

// Si querés verificar que se borró:
const resultado = await cloudinary.uploader.destroy("avatares/foto");
console.log(resultado.result); // "ok" o "not found"
```

Por eso guardamos el `public_id` en la DB junto con la URL:

```js
// En el modelo Usuario
cloudinaryPublicId: { type: String, default: null }
```

---

## 8. Manejo de errores de Cloudinary

```js
try {
  const resultado = await cloudinary.uploader.upload(archivo);
} catch (err) {
  // err.message contiene el detalle del error
  // err.http_code contiene el status HTTP de Cloudinary
  console.error("Error Cloudinary:", err.message);
}
```

---

## 📎 Documentación oficial

| Herramienta | Link |
|---|---|
| Cloudinary Node SDK | https://cloudinary.com/documentation/node_integration |
| multer-storage-cloudinary | https://www.npmjs.com/package/multer-storage-cloudinary |
| Transformaciones | https://cloudinary.com/documentation/transformation_reference |
| Dashboard | https://console.cloudinary.com |

---

## ✅ Checklist de salida

- [ ] Tengo cuenta en Cloudinary y las 3 credenciales en `.env`.
- [ ] Sé subir una imagen con `cloudinary.uploader.upload()`.
- [ ] Sé usar `multer-storage-cloudinary` para ir directo a la nube.
- [ ] Entiendo qué es el `public_id` y por qué lo guardo en la DB.
- [ ] Sé borrar una imagen de Cloudinary con el `public_id`.
- [ ] Sé construir URLs de transformación (resize, circular, calidad auto).
- [ ] La ruta de avatar usa Cloudinary, no disco local.

➡️ Abrí **`LIVE-CODING.md`** para el paso a paso.
