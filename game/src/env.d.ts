interface ImportMeta { readonly env: { readonly MODE: string; readonly BASE_URL: string; readonly VITE_GA_ID?: string; readonly VITE_TRAM?: string; readonly VITE_MAIL?: string } }
declare module 'qrcode' { const q: { toDataURL(s: string, o?: object): Promise<string> }; export default q; }
declare module '*.css';
