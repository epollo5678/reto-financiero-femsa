/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Paquetes que solo corren en el servidor y no deben empaquetarse con webpack.
    serverComponentsExternalPackages: ["postgres", "exceljs", "docx"],
    // Las páginas ya visitadas o precargadas se reutilizan en el navegador (navegación casi instantánea).
    staleTimes: { dynamic: 120, static: 300 },
  },
};

export default nextConfig;
