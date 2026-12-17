---
title: "Testando os erros da API no Cypress: 400, 404 e failOnStatusCode"
published: true
description: "Como conferir o não do servidor no Cypress: códigos de status, mensagem de erro e a pegadinha do failOnStatusCode."
tags: cypress, api, testing, braziliandevs
canonical_url: https://tsvini.github.io/flowdesk/vida-de-qa/tutoriais/teste-de-api-erros-cypress/
cover_image: https://tsvini.github.io/flowdesk/vida-de-qa/img/udemy_capa2.jpg
---

*Esse tutorial é baseado no episódio 41 do meu curso Vida de QA.*

Quase todo mundo testa a API dizendo sim. Mas metade do trabalho de um servidor é dizer não. Chamado sem título? Não. Chamado de um cliente que não existe? Não. Buscar o chamado número 9000? Não existe. E o jeito de dizer não importa tanto quanto dizer sim.

## Um não bom e um não ruim

Um não bom tem o código certo e uma mensagem que explica o que corrigir. Um não ruim é o servidor quebrar com 500, ou pior: aceitar e guardar lixo.

- **400:** o pedido veio errado. A culpa é de quem pediu.
- **404:** não encontrado.
- **500:** o servidor quebrou.

No curso, o relatório do mês veio com trinta chamados de um cliente que não existe. O servidor aceitou tudo, calado. É exatamente o tipo de bug que só um teste do "não" pega.

## O primeiro teste: o chamado 9000

Em Gherkin, o cenário fica assim:

`chamados.feature`

```gherkin
Cenário: Chamado que não existe
  Quando eu peço o chamado 9000
  Então o servidor responde 404
  E a mensagem de erro diz "não encontrado"
```

Só que, ao rodar, o teste fica vermelho antes mesmo de conferir a mensagem. O Cypress reprovou sozinho no 404.

## A pegadinha: failOnStatusCode

Por padrão, o Cypress reprova o teste quando o servidor responde com erro. No dia a dia isso é ótimo. Mas quando o erro é justamente o que você quer conferir, atrapalha. E o próprio Cypress sugere a saída na mensagem: `failOnStatusCode: false`.

Traduzindo o nome: falhar pelo código de status. Com `false`, essa reprovação automática fica desligada, só nesse pedido. A resposta chega, e quem confere é o teste.

Pra levar essa opção, o pedido vira um objeto entre chaves, com pares de nome e valor. Um par é o endereço, o outro é o `failOnStatusCode`:

`api.steps.js`

```javascript
// failOnStatusCode: false deixa a resposta de erro chegar, quem confere é o teste
When('eu peço o chamado {int}', (id) => {
  cy.request({ url: api(`/chamados/${id}`), failOnStatusCode: false }).as('resposta');
});

Then('o servidor responde {int}', (status) => {
  cy.get('@resposta').then((r) => expect(r.status, 'status').to.eq(status));
});

Then('a mensagem de erro diz {string}', (trecho) => {
  cy.get('@resposta').then((r) => expect(r.body.erro, 'mensagem de erro').to.contain(trecho));
});
```

O `contain` quer dizer contém: a mensagem tem que ter esse pedaço, não precisa ser igual. Rodando de novo, fica verde: o 404 chegou, e o teste conferiu o código e a mensagem.

## Quais erros valem mais?

Você tem tempo pra três testes de erro no criar chamado. Quais escolhe?

- **A)** Título vazio, título só com espaços e título com mil letras.
- **B)** Título vazio, cliente que não existe e prioridade inválida.
- **C)** Título com emoji, título em inglês e título com acento.

> **Ver a resposta**
>
> É a B: cada um testa uma regra diferente do servidor. Na A, são três jeitos da mesma regra. Na C, nenhum desses devia ser erro.

## Três cenários numa tabela só

Os três usam a mesma estrutura, então viram um Esquema do Cenário: cada linha da tabela vira um cenário, e o caso aparece no nome.

`chamados.feature`

```gherkin
Esquema do Cenário: O servidor recusa chamado errado: <caso>
  Quando eu crio pelo servidor um chamado com título "<título>", cliente "<cliente>" e prioridade "<prioridade>"
  Então o servidor responde 400
  E a mensagem de erro diz "<mensagem>"

  Exemplos:
    | caso                   | título      | cliente          | prioridade | mensagem                  |
    | título vazio           |             | Panificadora Sol | alta       | título é obrigatório      |
    | cliente que não existe | Forno parou | Padaria Fantasma | alta       | Cliente não encontrado    |
    | prioridade inválida    | Forno parou | Panificadora Sol | gigante    | use baixa, média ou alta  |
```

O passo novo manda o POST no mesmo formato de objeto: `method` é o método, `body` é o corpo, e o `failOnStatusCode: false` deixa o 400 chegar até o teste.

`api.steps.js`

```javascript
When('eu crio pelo servidor um chamado com título {string}, cliente {string} e prioridade {string}', (titulo, cliente, prioridade) => {
  cy.request({ method: 'POST', url: api('/chamados'), body: { titulo, cliente, prioridade }, failOnStatusCode: false }).as('resposta');
});
```

Uma tabela, três cenários, e fácil de ler até pra quem não programa.

## O bug do cliente fantasma

No curso, o aluno liga o bug do servidor e roda de novo. Vermelho: o servidor respondeu 201, criado, a um chamado de um cliente que não existe. Onde devia ser 400. Esse bug enche o banco de chamado órfão, e ninguém descobre até o relatório do mês sair errado. Com o teste, ele aparece no mesmo dia.

## Resumindo

- Um não bom tem o código certo e uma mensagem que explica o que corrigir.
- Pra conferir um erro no Cypress, use `failOnStatusCode: false` no pedido: quem confere é o seu teste.
- Escolha testes de erro que cobrem regras diferentes, não três jeitos da mesma regra.

---

Se quiser continuar daqui, o tutorial também tá no meu site, com botão de copiar em cada código: https://tsvini.github.io/flowdesk/vida-de-qa/tutoriais/teste-de-api-erros-cypress/?origem=devto

E lá tem os outros tutoriais grátis e os meus cursos (Cypress, Playwright e Vida de QA): https://tsvini.github.io/flowdesk/vida-de-qa/?origem=devto
