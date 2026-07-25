// ============================================================
// index.js — Transformaciones on-the-fly de Cloudinary
// npm install → node index.js
// ============================================================

require("dotenv").config();
const cloudinary = require("cloudinary").v2;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key:    process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

async function demo() {
  console.log("🔮 Demo de transformaciones Cloudinary\n");

  // Subir imagen base
  const { public_id, secure_url } = await cloudinary.uploader.upload(
    "https://images.unsplash.com/photo-1529665253569-6d01c0eaf7b6?w=800",
    { folder: "demo-transformaciones", public_id: "persona-demo", overwrite: true }
  );

  console.log("✅ Imagen base subida:", secure_url);
  console.log("\n━━━ TRANSFORMACIONES ━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  const demos = [
    {
      nombre: "Thumbnail cuadrado 100x100",
      params: { width: 100, height: 100, crop: "fill" },
      uso:    "Iconos de usuario en listas"
    },
    {
      nombre: "Avatar circular 200x200",
      params: { width: 200, height: 200, crop: "fill", radius: "max" },
      uso:    "Foto de perfil"
    },
    {
      nombre: "Avatar circular con detección de cara",
      params: { width: 200, height: 200, crop: "fill", gravity: "face", radius: "max" },
      uso:    "Foto de perfil centrada en la cara"
    },
    {
      nombre: "Banner ancho 1200x400",
      params: { width: 1200, height: 400, crop: "fill" },
      uso:    "Header de perfil"
    },
    {
      nombre: "Calidad auto (más liviana)",
      params: { quality: "auto", fetch_format: "auto" },
      uso:    "Optimizar para web"
    },
    {
      nombre: "WebP 400px",
      params: { width: 400, format: "webp" },
      uso:    "Navegadores modernos"
    },
    {
      nombre: "Escala a 800px de ancho",
      params: { width: 800, crop: "scale" },
      uso:    "Mantener proporción"
    },
    {
      nombre: "Blur (imagen borrosa)",
      params: { effect: "blur:400" },
      uso:    "Placeholder mientras carga"
    },
    {
      nombre: "Escala de grises",
      params: { effect: "grayscale" },
      uso:    "Usuarios inactivos / baneados"
    },
  ];

  demos.forEach(({ nombre, params, uso }) => {
    const url = cloudinary.url(public_id, { ...params, secure: true });
    console.log(`📐 ${nombre}`);
    console.log(`   Uso: ${uso}`);
    console.log(`   URL: ${url}\n`);
  });

  // Limpiar
  await cloudinary.uploader.destroy(public_id);
  console.log("🗑️  Imagen de demo borrada.");
  console.log("\n💡 Copiá cualquiera de esas URLs y pegala en el navegador.");
}

demo().catch(console.error);
