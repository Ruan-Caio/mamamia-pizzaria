# Mamamia Pizzaria — demonstração Neon Forno

Cardápio e pedidos demonstrativos em HTML, CSS e JavaScript puro. Todos os preços e pedidos são fictícios, sem validade comercial.

## Executar localmente

Os módulos JavaScript precisam ser servidos por HTTP; abrir `index.html` com `file://` não é suportado.

### VS Code Live Server

Abra `index.html` pelo Live Server e use o endereço local exibido pela extensão.

### Servidor HTTP do Python

No terminal, dentro da pasta do projeto:

```powershell
python -m http.server 8000
```

Abra `http://localhost:8000/` no navegador. O projeto não exige `npm install`.

## Modo local

Sem `js/supabase-config.local.js`, a página usa o catálogo local. A configuração local é ignorada pelo Git; o arquivo público `js/supabase-config.js` permanece vazio por padrão. O carrinho guarda somente IDs e quantidades no `localStorage`; os preços são lidos do catálogo. Finalizar gera um identificador somente em memória, sem salvar o pedido remotamente, enviar WhatsApp, cobrar ou solicitar entrega.

## Ativar o Supabase demonstrativo

Esta integração continua em modo de demonstração. Ela salva pedidos fictícios no banco e não representa uma operação comercial.

1. Crie um projeto Supabase Free na sua própria conta. Não compartilhe senha nem tokens privados.
2. No projeto, abra o **SQL Editor** e execute uma vez o arquivo `supabase/migrations/202612130001_demo_orders.sql`.
3. Execute também `supabase/migrations/202612150001_demo_combos.sql` para liberar a categoria e inserir os três combos demonstrativos.
4. Confira se as tabelas `products`, `orders` e `order_items` foram criadas e se o catálogo mostra seis pizzas e três combos.
5. Obtenha a URL do projeto e a chave **publishable** no painel Supabase, em **Connect** ou **Settings → API Keys**. A chave antiga `anon` também é aceita. A documentação oficial explica as [chaves API](https://supabase.com/docs/guides/getting-started/api-keys) e as [rotas REST](https://supabase.com/docs/guides/api/creating-routes).
6. Copie `js/supabase-config.local.example.js` como `js/supabase-config.local.js` e preencha a URL e a chave pública nesse arquivo local:

   ```js
   export const supabaseConfig = Object.freeze({
       url: "https://SEU-PROJETO.supabase.co",
       anonKey: "sb_publishable_..."
   });
   ```

7. Sirva a página por HTTP e atualize. A faixa abaixo do aviso do cardápio informa se está no modo local ou conectado ao Supabase.
8. Para conferir a RPC, adicione uma pizza ou combo, finalize a demonstração e compare o identificador mostrado com a nova linha em `orders`. Confira as quantidades, nomes e valores de `order_items` no painel do Supabase. O navegador não recebe permissão de leitura para pedidos.

Use somente `sb_publishable_...` ou uma chave pública antiga `anon`. **Nunca use `sb_secret_...` ou `service_role` no navegador**: essas chaves podem ignorar RLS e conceder acesso amplo. A chave pública, sozinha, não protege dados; as permissões das tabelas e a RPC fazem essa limitação. Não remova `js/supabase-config.local.js` do `.gitignore` nem o envie ao repositório.

Se apenas um dos dois campos de configuração for preenchido, a página informa que a configuração está incompleta e permanece no modo local. Se o Supabase estiver configurado, mas uma consulta ou gravação falhar, a página informa o erro; não transforma a falha em pedido local bem-sucedido e mantém o carrinho.

Se a conexão cair depois de enviar a RPC, pode não ser possível saber pelo navegador se o banco confirmou a transação. Nesse caso, confira `orders` no painel antes de tentar de novo para evitar duplicar o pedido demonstrativo.

### Testar o link temporário para WhatsApp

1. Use a página em `localhost`; o recurso fica bloqueado em outros domínios.
2. Finalize um pedido demonstrativo confirmado no Supabase. Na confirmação, digite o número de destino da pizzaria, somente dígitos: `55` + DDD + telefone. O cliente não informa o próprio telefone. O número fica apenas na memória desta página até fechar o diálogo; não o compartilhe aqui.
3. Clique em **Preparar mensagem** e depois em **Abrir pedido no meu WhatsApp**.
4. Confira o destinatário e o texto no WhatsApp e toque em **Enviar** lá. O site não envia a mensagem automaticamente nem consegue afirmar que ela foi enviada.
5. Fechar a confirmação limpa o campo. Quando a demonstração acabar, peça a remoção do campo, link e módulo correspondentes do site.

O texto contém apenas identificador, nomes, quantidades e valores fictícios do pedido. O número não é enviado à RPC nem salvo no Supabase. Não use este recurso em uma página publicada.

## O que a RPC protege

- Pede somente os IDs dos produtos e quantidades; preço, subtotal e total enviados pelo navegador não são aceitos.
- Confere estrutura dos itens, IDs repetidos, disponibilidade, sinalizador demonstrativo e quantidades de 1 a 99.
- Lê preços atuais e calcula valores no PostgreSQL, em centavos, gravando o pedido e seus snapshots em uma transação.
- Usa RLS para permitir leitura pública somente de produtos ativos demonstrativos. Pedidos e itens não têm leitura nem escrita direta para `anon`/`authenticated`; a função tem `search_path` vazio e execução concedida explicitamente.

Como o endpoint é público, qualquer pessoa pode chamar a RPC e criar pedidos de teste. Não use estes dados como fluxo comercial; antes de uma produção seria necessário adicionar proteção contra abuso, retenção e operação real.

## Testes

Com Node.js 18 ou superior, na pasta do projeto:

```powershell
npm test
```

Os testes usam `node:test` e não instalam bibliotecas. Cobrem regras puras, links demonstrativos do WhatsApp, transporte HTTP simulado, validação de respostas, seleção entre serviço local e Supabase, contratos da interface e verificações estáticas de segurança SQL. Os testes não executam a migração nem substituem a conferência no seu projeto.

## Estrutura

```text
index.html
style.css
script.js                 # original preservado; não carregado
js/
  app.js                  # interface e eventos
  catalog.js              # regras puras do catálogo
  cart.js                 # carrinho e cálculos em centavos
  orders.js               # pedido local demonstrativo
  storage.js              # armazenamento somente de IDs/quantidades
  supabase-config.js      # configuração vazia e segura para o repositório
  supabase-config.local.example.js # modelo para configuração local
  whatsapp-demo.js       # valida número e monta o link demonstrativo
  services/
    data-service.js       # contrato comum de dados
    demo-service.js       # catálogo e pedido locais
    select-data-service.js # escolhe o serviço pelo config
    supabase-service.js    # adaptador REST nativo com fetch
supabase/migrations/      # esquema demonstrativo, RLS e RPC
tests/                    # testes Node.js
assets/                   # imagens locais e créditos
```

## Limites

Não há WhatsApp Business API, envio automático, pagamento, entrega, autenticação, dados pessoais ou formulário de contato conectado. O link click-to-chat é opcional, abre só após ação explícita e pode ser desativado limpando o número local. `script.js` continua preservado e não é carregado pela página.
