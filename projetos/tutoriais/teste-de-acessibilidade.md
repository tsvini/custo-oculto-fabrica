---
title: "Teste de acessibilidade na prática: teclado, leitor de tela e axe"
published: true
description: "Três jeitos de testar acessibilidade: só com o teclado, pelo nome que o leitor de tela fala e com o robô axe no Cypress."
tags: a11y, cypress, testing, braziliandevs
canonical_url: https://tsvini.github.io/flowdesk/vida-de-qa/tutoriais/teste-de-acessibilidade/
cover_image: https://tsvini.github.io/flowdesk/vida-de-qa/img/udemy_capa2.jpg
---

*Esse tutorial é baseado nos episódios 53 a 56 do meu curso Vida de QA.*

Os testes estão todos verdes, e mesmo assim uma cliente não consegue abrir um chamado. Ela é cega e usa um leitor de tela. Quando chega no botão de enviar, o leitor fala só: "botão". Os testes conferem se o botão funciona quando alguém clica. Nenhum confere se alguém consegue saber que ele existe.

## O que é acessibilidade

Acessibilidade é o sistema funcionar pra todo mundo, inclusive pra quem não enxerga, não ouve, não usa mouse ou enxerga pouco. No Brasil são milhões de pessoas com alguma deficiência, e a Lei Brasileira de Inclusão diz que site e sistema precisam ser acessíveis.

Mas não é só deficiência. Quem quebrou o braço e usa só o teclado. Quem está no sol forte e mal vê a tela. Quem tem setenta anos e enxerga menos. Um dia, todo mundo precisa de acessibilidade.

Aqui vão três jeitos de testar: só com o teclado, ouvindo o que o leitor de tela fala, e com um robô que acha os problemas mais comuns.

## 1. Tire o mouse

A primeira coisa de um teste de acessibilidade não é instalar ferramenta: é tirar o mouse e usar só o teclado. É de graça, e já mostra onde a tela falha.

- **Tab** vai pro próximo item. **Shift + Tab** volta.
- **Enter** aperta o botão. **Espaço** marca a caixinha.

Três coisas pra conferir:

1. **Você sabe onde está?** O item escolhido precisa de uma borda bem visível. Isso se chama foco. Tem time que tira a borda porque acha feia. Pra quem usa mouse, nada muda. Pra quem usa teclado, a tela vira um labirinto.
2. **A ordem faz sentido?** O foco tem que seguir a ordem da tela: título, descrição, cliente, enviar. Se ele pula pra outro canto e volta, a pessoa se perde.
3. **Dá pra chegar em tudo?** Todo botão, todo campo, todo link. Se algo só abre com clique, quem não usa mouse não abre.

E isso dá pra automatizar: o Cypress tem um comando que aperta teclas de verdade, inclusive o Tab. O cenário do curso, em Gherkin:

`teclado.feature`

```gherkin
Cenário: O Tab segue a ordem do formulário
  Dado que estou no FlowDesk depois do e-mail da Paula
  E eu abro o novo chamado
  E eu escrevo o título e a descrição
  Quando eu clico no título e aperto Tab
  Então o foco está na descrição
  Quando eu aperto Tab
  Então o foco está no cliente
  Quando eu aperto Tab
  Então o foco está no botão de enviar
  Quando eu aperto Enter
  Então aparece a mensagem de chamado criado
```

Nos passos, o `focus` põe o foco no título pra começar, o `cy.press` aperta uma tecla de verdade, e o `cy.focused` devolve quem está com o foco agora:

`teclado.steps.js (trecho)`

```javascript
When('eu aperto Tab', () => {
  cy.press(Cypress.Keyboard.Keys.TAB);
});

// o Enter vai pra quem está com o foco: aqui, o botão de enviar
When('eu aperto Enter', () => {
  cy.focused().type('{enter}');
});
```

## 2. Ouça o que o leitor de tela fala

O leitor de tela fala duas coisas de cada item: **o que é** e **qual é o nome**. "Botão, enviar chamado." "Campo de texto, título."

Esse nome é o nome acessível, e ele nem sempre é o texto que aparece na tela. O botão do exemplo mostra só um desenho de avião de papel, sem texto nenhum. Pro leitor, ele não tem nome. O conserto é dar a ele um nome escondido, que só o leitor de tela lê: "Enviar chamado". Na tela, nada muda.

Todo sistema tem um leitor de tela de graça. Ligue o do seu computador, passe pela tela e feche os olhos. Procure três coisas: todo campo tem nome (que vem do rótulo em cima do campo), todo botão tem nome (principalmente os que são só um desenho) e toda imagem que importa tem descrição.

No Cypress, isso vira teste com a Testing Library, uma biblioteca que procura os elementos do jeito que a pessoa percebe. Em vez de procurar o botão pelo jeito que ele foi feito, você procura pelo papel e pelo nome. Se o teste acha, o leitor de tela também acha:

`nome.steps.js (trecho)`

```javascript
// findByRole procura pelo papel (campo, botão) e pelo nome que a pessoa ouve
When('eu preencho o chamado {string} achando cada campo pelo nome', (nome) => {
  cy.fixture('chamados').then((m) => {
    cy.findByRole('textbox', { name: /título/i }).type(m[nome].titulo);
    cy.findByRole('textbox', { name: /descrição/i }).type(m[nome].descricao);
    cy.findByRole('combobox', { name: 'Cliente' }).select(m[nome].cliente);
  });
});

When('eu clico no botão {string}', (nome) => {
  cy.findByRole('button', { name: nome }).click();
});
```

No cenário, o passo fica assim: `E eu clico no botão "Enviar chamado"`.

Textbox é campo de texto, combobox é a lista de opções e button é botão. O `name` é o nome acessível. As barras em volta e o `i` no fim querem dizer: tanto faz maiúscula ou minúscula. Se alguém tirar o nome do botão de novo, esse teste fica vermelho.

## 3. Chame o robô: axe

Testar com o teclado e com o leitor de tela pega muita coisa, mas leva tempo, e ninguém faz isso em toda tela, todo dia. Pros problemas mais comuns existe um robô, o axe. Ele lê a tela inteira e confere dezenas de regras de uma vez: campo sem nome, botão sem nome, imagem sem descrição, cor sem contraste, título fora de ordem.

No curso, ele entra no Cypress com dois comandos, configurados uma vez no arquivo de suporte: um carrega o robô na página e o outro manda ele conferir. Depois, é uma linha por tela:

`robo.steps.js`

```javascript
// o robô confere dezenas de regras; aqui só os problemas graves e críticos bloqueiam
Then('o robô não acha problema grave de acessibilidade', () => {
  cy.injectAxe();
  cy.checkA11y(['critical', 'serious']);
});
```

O robô dá uma gravidade pra cada problema. `critical` é crítico e `serious` é grave: só esses dois travam o teste.

E se o robô achar quarenta problemas no sistema inteiro?

- **A)** Liga o robô em todas as telas e bloqueia o pipeline até zerar os quarenta.
- **B)** Liga só nas telas novas e deixa o resto pra depois.
- **C)** Separa os mais graves, conserta esses primeiro e liga o robô tela por tela, conforme cada uma fica limpa.

> **Ver a resposta**
>
> É a C. A A trava o time por semanas, e todo mundo passa a odiar o robô. A B deixa os quarenta problemas pra sempre: depois nunca chega. Na C, cada tela que fica limpa ganha o robô no pipeline, e não pode mais piorar.

Uma coisa importante: o robô acha uma parte dos problemas, não todos. Ele não sabe se a ordem do foco faz sentido, nem se o nome do botão é claro. Isso continua com você.

## Resumindo

- Tire o mouse: o foco tem que aparecer, seguir uma ordem que faz sentido e chegar em todo lugar.
- Campo, botão e imagem precisam de um nome que o leitor de tela fala. Se o teste acha pelo nome, o leitor também acha.
- O robô olha a tela inteira de uma vez e entra tela por tela, conforme cada uma fica limpa.

---

Se quiser continuar daqui, o tutorial também tá no meu site, com botão de copiar em cada código: https://tsvini.github.io/flowdesk/vida-de-qa/tutoriais/teste-de-acessibilidade/?origem=devto

E lá tem os outros tutoriais grátis e os meus cursos (Cypress, Playwright e Vida de QA): https://tsvini.github.io/flowdesk/vida-de-qa/?origem=devto
