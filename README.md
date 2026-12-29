# Nuve Sleep

Tema Shopify em Liquid com uma prévia local, catálogo e arquivos de migração.

**[Baixar o tema para instalar na Shopify](https://github.com/lilyevebr/nuvesleep/raw/refs/heads/main/downloads/Nuve-tema.zip)**

## Instalação

1. Envie [Nuve-tema.zip](downloads/Nuve-tema.zip) em **Loja virtual → Temas**. O arquivo **Download ZIP** do GitHub inclui o repositório inteiro e não serve para importar o tema.
2. Importe [o CSV do catálogo](migracao/Nuve-produtos.csv) em **Produtos**. Os 21 produtos e 200 variantes entram como rascunho. Preserve os identificadores de URL para manter os layouts específicos.
3. Revise preço, moeda, estoque e disponibilidade. Envie os [vídeos](migracao/videos) à biblioteca da Shopify e vincule cada um no editor.
4. Siga o [guia de instalação](migracao/LEIA-ME.txt) e as [instruções dos kits](migracao/KITS.txt). Teste o carrinho e o checkout antes de publicar.

## Nebulizador V2

[Abrir a V2 na prévia local](http://127.0.0.1:4173/products/nuve-nebuliser-v2) · [CSV só da V2](migracao/Nuve-V2.csv) · [Configurar os pacotes](migracao/KITS.txt)

A V2 usa quatro variantes com preço próprio e uma linha por pacote no carrinho. Os SKUs determinam a composição dos pacotes. Configure o estoque de cada variante e a separação dos pedidos antes de vender. O CSV completo já inclui a V2. Se o produto já existe, revise as variantes no painel antes de importar.

No nebulizador anterior, o kit com estojo grátis começa desativado no tema. Configure e teste o desconto automático na Shopify antes de habilitar a oferta. O tema não cria regras de frete, descontos ou reservas de estoque.

## Prévia local

Com Node.js 22 ou mais recente e npm, rode na raiz do repositório

```sh
npm ci
npm start
```

Acesse [a prévia](http://127.0.0.1:4173/). Para usar outra porta, rode `npm start -- 4180`. Encerre com Ctrl+C.

A prévia usa LiquidJS e os dados de [preview/products.json](preview/products.json). O catálogo de teste usa fotos locais. Os kits estão habilitados e o carrinho fica na memória do servidor. Pagamentos, formulários e integrações externas são simulados.

## Desenvolvimento

Os diretórios `assets`, `config`, `layout`, `locales`, `sections`, `snippets` e `templates` formam o tema. O restante do repositório reúne o servidor local, o pacote de instalação e [os materiais de migração](migracao).

- `npm run check` executa o Shopify Theme Check.
- `npm run package` gera `downloads/Nuve-tema.zip` com os arquivos do tema no último commit. Faça commit das mudanças no código antes de empacotar e inclua o ZIP atualizado em seguida.
