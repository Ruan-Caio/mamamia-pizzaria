const REQUIRED_METHODS = ["getProducts", "createDemoOrder"];

export function createDataService(adapter) {
    if (!adapter || typeof adapter !== "object") {
        throw new TypeError("O serviço de dados precisa ser um objeto.");
    }

    for (const method of REQUIRED_METHODS) {
        if (typeof adapter[method] !== "function") {
            throw new TypeError(`O serviço de dados precisa implementar ${method}().`);
        }
    }

    return Object.freeze({
        async getProducts(...args) {
            return adapter.getProducts(...args);
        },
        async createDemoOrder(...args) {
            return adapter.createDemoOrder(...args);
        }
    });
}
