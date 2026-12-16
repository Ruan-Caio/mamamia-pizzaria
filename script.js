// Navegação do menu mobile
const menu = document.querySelector(".menu");
const botaoMenu = document.querySelector(".menu-toggle");

botaoMenu.addEventListener("click", () => {
    const estaAberto = menu.classList.toggle("active");
    botaoMenu.setAttribute("aria-expanded", String(estaAberto));
});

menu.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", fecharMenuMobile);
});

function fecharMenuMobile() {
    menu.classList.remove("active");
    botaoMenu.setAttribute("aria-expanded", "false");
}

// Catálogo local. A API poderá fornecer os mesmos campos depois.
const listaPizzas = document.querySelector("#lista-pizzas");
const pizzas = [...listaPizzas.querySelectorAll("[data-product-id]")];
const produtos = new Map(
    pizzas.map((pizza) => {
        const id = pizza.dataset.productId;
        const valor = pizza.dataset.price;

        return [id, {
            id,
            categoria: pizza.dataset.category,
            nome: pizza.querySelector("h3").textContent.trim(),
            preco: valor === undefined || valor === "" ? null : Number(valor)
        }];
    })
);

// Filtros do cardápio
const botoesFiltro = [...document.querySelectorAll("[data-filter]")];
const statusFiltro = document.querySelector("#filter-status");

function filtrarCardapio(categoria) {
    let quantidadeVisivel = 0;

    pizzas.forEach((pizza) => {
        const deveMostrar = categoria === "all" || pizza.dataset.category === categoria;
        pizza.hidden = !deveMostrar;

        if (deveMostrar) quantidadeVisivel += 1;
    });

    botoesFiltro.forEach((botao) => {
        botao.setAttribute("aria-pressed", String(botao.dataset.filter === categoria));
    });

    const nomeCategoria = botoesFiltro.find((botao) => botao.dataset.filter === categoria)?.textContent.trim();
    statusFiltro.textContent = categoria === "all"
        ? `Mostrando todas as ${quantidadeVisivel} pizzas.`
        : `Mostrando ${quantidadeVisivel} ${quantidadeVisivel === 1 ? "pizza" : "pizzas"} da categoria ${nomeCategoria}.`;
}

botoesFiltro.forEach((botao) => {
    botao.addEventListener("click", () => filtrarCardapio(botao.dataset.filter));
});

// Carrinho em memória enquanto a página estiver aberta
const dialogoCarrinho = document.querySelector("#cart-panel");
const botaoAbrirCarrinho = document.querySelector("[data-cart-open]");
const botaoFecharCarrinho = document.querySelector("[data-cart-close]");
const contadorCarrinho = document.querySelector("#cart-count");
const mensagemCarrinhoVazio = document.querySelector("#cart-empty");
const listaItensCarrinho = document.querySelector("#cart-items");
const modeloItemCarrinho = document.querySelector("#cart-item-template");
const resumoCarrinho = document.querySelector("#cart-summary");
const subtotalCarrinho = document.querySelector("#cart-subtotal");
const statusFinalizacao = document.querySelector("#cart-checkout-status");
const itensCarrinho = new Map();
const formatarMoeda = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL"
});

function abrirCarrinho() {
    if (!dialogoCarrinho.open) dialogoCarrinho.showModal();
    botaoAbrirCarrinho.setAttribute("aria-expanded", "true");
}

function fecharCarrinho() {
    if (dialogoCarrinho.open) dialogoCarrinho.close();
    botaoAbrirCarrinho.setAttribute("aria-expanded", "false");
}

botaoAbrirCarrinho.addEventListener("click", abrirCarrinho);
botaoFecharCarrinho.addEventListener("click", fecharCarrinho);

dialogoCarrinho.addEventListener("close", () => {
    botaoAbrirCarrinho.setAttribute("aria-expanded", "false");
});

dialogoCarrinho.addEventListener("click", (evento) => {
    if (evento.target === dialogoCarrinho) fecharCarrinho();
});

listaPizzas.addEventListener("click", (evento) => {
    const botaoAdicionar = evento.target.closest("[data-add-to-cart]");
    if (!botaoAdicionar) return;

    const id = botaoAdicionar.dataset.addToCart;
    if (!produtos.has(id)) return;

    itensCarrinho.set(id, (itensCarrinho.get(id) || 0) + 1);
    atualizarCarrinho();
});

listaItensCarrinho.addEventListener("click", (evento) => {
    const botao = evento.target.closest("button");
    if (!botao) return;

    const linha = botao.closest("[data-cart-line]");
    if (!linha) return;

    const id = linha.dataset.productId;
    const quantidade = itensCarrinho.get(id);
    if (!quantidade) return;

    if (botao.matches("[data-quantity-increase]")) {
        itensCarrinho.set(id, quantidade + 1);
    } else if (botao.matches("[data-quantity-decrease]")) {
        if (quantidade === 1) itensCarrinho.delete(id);
        else itensCarrinho.set(id, quantidade - 1);
    } else if (botao.matches("[data-cart-remove]")) {
        itensCarrinho.delete(id);
    } else {
        return;
    }

    atualizarCarrinho();
});

function atualizarCarrinho() {
    listaItensCarrinho.replaceChildren();

    let quantidadeTotal = 0;
    let subtotal = 0;
    let todosTemPreco = itensCarrinho.size > 0;

    itensCarrinho.forEach((quantidade, id) => {
        const produto = produtos.get(id);
        if (!produto) return;

        quantidadeTotal += quantidade;
        const linha = modeloItemCarrinho.content.firstElementChild.cloneNode(true);
        linha.dataset.cartLine = "";
        linha.dataset.productId = id;
        linha.querySelector("[data-cart-item-name]").textContent = produto.nome;
        linha.querySelector("[data-cart-item-quantity]").value = quantidade;
        linha.querySelector("[data-cart-item-quantity]").textContent = quantidade;
        linha.querySelector(".cart-item-quantity").setAttribute("aria-label", `Quantidade de ${produto.nome}`);
        linha.querySelector("[data-quantity-decrease]").setAttribute("aria-label", `Diminuir quantidade de ${produto.nome}`);
        linha.querySelector("[data-quantity-increase]").setAttribute("aria-label", `Aumentar quantidade de ${produto.nome}`);
        linha.querySelector("[data-cart-remove]").setAttribute("aria-label", `Remover ${produto.nome} do pedido`);

        const preco = linha.querySelector("[data-cart-item-price]");
        if (Number.isFinite(produto.preco) && produto.preco >= 0) {
            preco.textContent = formatarMoeda.format(produto.preco * quantidade);
            subtotal += produto.preco * quantidade;
        } else {
            preco.hidden = true;
            todosTemPreco = false;
        }

        listaItensCarrinho.append(linha);
    });

    contadorCarrinho.textContent = quantidadeTotal;
    botaoAbrirCarrinho.setAttribute("aria-label", `Abrir seu pedido, ${quantidadeTotal} ${quantidadeTotal === 1 ? "item" : "itens"}`);
    mensagemCarrinhoVazio.hidden = quantidadeTotal > 0;
    resumoCarrinho.hidden = !todosTemPreco;
    subtotalCarrinho.value = formatarMoeda.format(subtotal);
    subtotalCarrinho.textContent = formatarMoeda.format(subtotal);
    statusFinalizacao.textContent = quantidadeTotal === 0
        ? ""
        : todosTemPreco
            ? "Subtotal calculado. A finalização do pedido ficará disponível em breve."
            : "Os preços ainda não estão definidos para todas as pizzas.";
    // O pedido só poderá ser enviado depois de conectar um serviço de atendimento/API.
}

filtrarCardapio("all");
atualizarCarrinho();
