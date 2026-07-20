/** @type {import('next').NextConfig} */
const nextConfig = {
  // pdf-parseはwebpackバンドル対象から外し、Node.jsでネイティブにrequireさせる
  // （バンドルすると "Object.defineProperty called on non-object" で実行時エラーになるため）
  experimental: {
    serverComponentsExternalPackages: ['pdf-parse'],
  },
};

export default nextConfig;
