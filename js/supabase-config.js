// Configuração pública segura por padrão. Credenciais locais ficam em
// supabase-config.local.js, arquivo ignorado pelo Git.
export const supabaseConfig = Object.freeze({
    url: "",
    anonKey: ""
});

export async function loadSupabaseConfig() {
    const localConfigUrl = new URL("./supabase-config.local.js", import.meta.url);
    let response;

    try {
        response = await fetch(localConfigUrl, { method: "HEAD", cache: "no-store" });
    } catch {
        return supabaseConfig;
    }

    if (!response.ok) return supabaseConfig;

    const localModule = await import(localConfigUrl.href);
    return localModule.supabaseConfig ?? supabaseConfig;
}
