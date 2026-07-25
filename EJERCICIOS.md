# 🥋 Ejercicios — Clase 10

---

## 🥋 Ejercicio 1 — Imágenes de productos en Cloudinary (25 min)

En tu proyecto (e-commerce o red social), subí imágenes de productos/posts a Cloudinary.

**Modelo:** agregar al schema de Producto/Post:
```js
imagenes: [{
  url:       String,   // URL de Cloudinary
  publicId:  String,   // para borrar después
}]
```

**Ruta:** `POST /api/productos/:id/imagenes`
- Acepta hasta 5 imágenes con `upload.array("imagenes", 5)`.
- Cada imagen va a Cloudinary con transformación de resize automático.
- Al borrar el producto, borrar también sus imágenes de Cloudinary.

**Criterios ✅**
- [ ] Las URLs son de Cloudinary (no localhost).
- [ ] Se ven en el dashboard de Cloudinary.
- [ ] Al borrar el producto se borran las imágenes.

---

## 🥋 Ejercicio 2 — Thumbnails automáticos (20 min)

Creá un endpoint `GET /api/perfil/avatar-tamaños` que devuelva la misma imagen
del avatar en 4 tamaños distintos usando la API de `cloudinary.url()`:

- `micro`: 30x30 circular (para notificaciones)
- `small`: 60x60 circular (para comentarios)
- `medium`: 150x150 (para tarjetas de perfil)
- `large`: 400x400 (para la página de perfil)

Todos con `quality: "auto"` y `fetch_format: "auto"`.

---

## 🏠 TAREA

- [ ] El avatar de tu proyecto usa Cloudinary (no disco local).
- [ ] Al actualizar el avatar, el anterior se borra del dashboard de Cloudinary.
- [ ] Al menos un recurso tiene imágenes en Cloudinary.
- [ ] No hay carpeta `uploads/` en el proyecto.
- [ ] Tests de Postman: URL contiene `cloudinary.com`, el dashboard muestra la imagen.
