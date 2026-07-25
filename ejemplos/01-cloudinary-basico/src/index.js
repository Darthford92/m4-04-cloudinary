// ============================================================
// index.js — Cloudinary básico: subir y borrar
// npm install → node index.js (necesita una imagen local)
// ============================================================

require("dotenv").config();
const cloudinary = require("cloudinary").v2;
const path = require("path");
const fs   = require("fs");

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key:    process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

async function demo() {
  console.log("☁️  Demo de Cloudinary\n");

  // ── 1. Verificar conexión ─────────────────────────────────
  console.log("━━━ 1. PING ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  const ping = await cloudinary.api.ping();
  console.log("Conexión:", ping.status);

  // ── 2. Crear imagen de prueba local ───────────────────────
  // Usamos una imagen de ejemplo de internet (URL externa)
  console.log("\n━━━ 2. SUBIR DESDE URL EXTERNA ━━━━━━━━━━━━━━━━");
  const resultado = await cloudinary.uploader.upload(
    "https://upload.wikimedia.org/wikipedia/commons/thumb/2/2f/Culinary_fruits_front_view.jpg/640px-Culinary_fruits_front_view.jpg",
    {
      folder:    "demo-clase",     // carpeta en Cloudinary
      public_id: "frutas-demo",   // nombre (opcional, sin extensión)
      overwrite: true,             // reemplazar si ya existe
    }
  );

  console.log("✅ Imagen subida:");
  console.log("   URL:       ", resultado.secure_url);
  console.log("   Public ID: ", resultado.public_id);
  console.log("   Formato:   ", resultado.format);
  console.log("   Tamaño:    ", resultado.width, "x", resultado.height, "px");
  console.log("   Bytes:     ", resultado.bytes);

  const publicId = resultado.public_id;

  // ── 3. Transformaciones ───────────────────────────────────
  console.log("\n━━━ 3. URLs CON TRANSFORMACIONES ━━━━━━━━━━━━━━━");

  const urls = {
    original:   cloudinary.url(publicId, { secure: true }),
    thumb100:   cloudinary.url(publicId, { width: 100, height: 100, crop: "fill", secure: true }),
    circular:   cloudinary.url(publicId, { width: 200, height: 200, crop: "fill", radius: "max", secure: true }),
    escalada:   cloudinary.url(publicId, { width: 800, crop: "scale", secure: true }),
    optimizada: cloudinary.url(publicId, { quality: "auto", fetch_format: "auto", secure: true }),
    webp:       cloudinary.url(publicId, { format: "webp", width: 400, secure: true }),
  };

  Object.entries(urls).forEach(([nombre, url]) => {
    console.log(`   ${nombre.padEnd(10)}: ${url.slice(0, 80)}...`);
  });

  console.log("\n💡 Abrí estas URLs en el navegador para ver las transformaciones.");

  // ── 4. Borrar la imagen ───────────────────────────────────
  console.log("\n━━━ 4. BORRAR ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  const borrado = await cloudinary.uploader.destroy(publicId);
  console.log("Resultado:", borrado.result); // "ok"
  console.log("✅ Imagen borrada de Cloudinary");

  // Verificar que ya no existe
  try {
    await cloudinary.api.resource(publicId);
    console.log("❌ Todavía existe (no debería)");
  } catch (err) {
    console.log("✅ Confirmado: la imagen ya no existe en Cloudinary");
  }
}

demo().catch(console.error);
