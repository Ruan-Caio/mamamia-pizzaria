const REQUIRED_TEXT_FIELDS = ["id", "category", "name", "description", "imageUrl"];

export function getActiveProducts(products) {
    return products.filter((product) => product.isAvailable === true);
}

export function findProduct(products, productId) {
    return products.find((product) => product.id === productId) ?? null;
}

export function filterProducts(products, category) {
    if (category === "all") return [...products];
    return products.filter((product) => product.category === category);
}

export function validateCatalog(products) {
    if (!Array.isArray(products)) {
        throw new TypeError("O catálogo precisa ser uma lista de produtos.");
    }

    const ids = new Set();

    for (const product of products) {
        if (!product || typeof product !== "object") {
            throw new TypeError("Cada produto do catálogo precisa ser um objeto.");
        }

        for (const field of REQUIRED_TEXT_FIELDS) {
            if (typeof product[field] !== "string" || product[field].trim() === "") {
                throw new TypeError(`O campo ${field} é obrigatório no catálogo.`);
            }
        }

        if (ids.has(product.id)) {
            throw new TypeError(`O ID duplicado ${product.id} não é permitido.`);
        }
        ids.add(product.id);

        const isLocalPath = product.imageUrl.startsWith("assets/")
            && !product.imageUrl.includes("..")
            && !product.imageUrl.includes("\\");
        const isSecureRemoteImage = /^https:\/\//i.test(product.imageUrl);
        if (!isLocalPath && !isSecureRemoteImage) {
            throw new TypeError("A imagem precisa usar um caminho local ou uma URL HTTPS segura.");
        }

        if (!Number.isSafeInteger(product.priceCents) || product.priceCents < 0) {
            throw new TypeError("O preço deve ser um número inteiro de centavos não negativo.");
        }

        if (typeof product.isAvailable !== "boolean") {
            throw new TypeError("A disponibilidade do produto precisa ser booleana.");
        }

        if (typeof product.isDemo !== "boolean") {
            throw new TypeError("A identificação demonstrativa do produto precisa ser booleana.");
        }
    }

    return products;
}
