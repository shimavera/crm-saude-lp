# Interface demonstrativa do Saúde CRM

## Controle do documento

Autoria: Juan Lourenço. Versão 1.1, 06/12/2026. Atualizada a captura da Visão Geral. A versão 1.0, de 29/09/2026, introduziu três interfaces demonstrativas.

## Visão Geral

A imagem da Visão Geral é uma captura do aplicativo React em um navegador local. O script fornece dados fictícios para a interface calcular os indicadores, incluindo oito vendas de R$ 42.600,00 ao todo. Ele usa um perfil de navegador temporário, intercepta as consultas ao banco de demonstração e bloqueia conexões externas. A imagem publicada tem 1600 × 940 pixels.

Para reproduzir, use o checkout do CRM correspondente à versão da interface e Chrome com Playwright instalado. Na pasta frontend do CRM, inicie o Vite local:

```sh
VITE_SUPABASE_URL=http://127.0.0.1:54321 VITE_SUPABASE_ANON_KEY=local_demo_only npm run dev -- --host 127.0.0.1 --port 4267 --strictPort
```

Na raiz do site, execute:

```sh
node docs/demo-product/capture-dashboard.cjs light
```

Se o Playwright estiver instalado em outro diretório, informe o caminho absoluto de seu módulo em `PLAYWRIGHT_MODULE`. Para conferir responsividade e contraste, use os modos `mobile` ou `dark` e informe um segundo argumento com o arquivo de saída.

## Conversas e Kanban

As duas outras telas são reconstruções estáticas com dados fictícios. Para gerar as imagens, sirva a raiz do site, abra `/docs/demo-product/index.html?view=conversas` ou `?view=kanban`, aguarde as fontes e capture em 1600 × 940. O modo `?view=dashboard` exibe a captura atual do aplicativo.

Somente as imagens em `assets/product/` entram no site. A galeria informa que os dados são fictícios.
