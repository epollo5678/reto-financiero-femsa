/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Paquetes que solo corren en el servidor y no deben empaquetarse con webpack.
    serverComponentsExternalPackages: ["postgres", "exceljs", "docx"],
  },
};

export default nextConfig;
