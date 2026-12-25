interface ImportMeta { readonly env: { readonly MODE: string; readonly BASE_URL: string } }
declare module 'qrcode' { const q: { toDataURL(s: string, o?: object): Promise<string> }; export default q; }
declare module '*.css';
