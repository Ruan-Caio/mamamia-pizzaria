export function selectDataService(config, { demoService, createSupabase }) {
    if (!demoService || typeof demoService.getProducts !== "function" || typeof demoService.createDemoOrder !== "function") {
        throw new TypeError("O serviço demonstrativo local não está configurado.");
    }
    if (typeof createSupabase !== "function") {
        throw new TypeError("O adaptador Supabase não está configurado.");
    }

    const url = typeof config?.url === "string" ? config.url.trim() : "";
    const anonKey = typeof config?.anonKey === "string" ? config.anonKey.trim() : "";
    if (!url && !anonKey) return { service: demoService, mode: "local", notice: "" };
    if (!url || !anonKey) {
        return {
            service: demoService,
            mode: "local",
            notice: "A configuração do Supabase está incompleta; o site está usando o modo local."
        };
    }

    return { service: createSupabase({ url, anonKey }), mode: "supabase", notice: "" };
}
