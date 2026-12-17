---
title: "IA nos testes: como usar sem cair nas invenções dela"
published: true
description: "Como revisar casos e testes escritos por IA, por que um teste verde pode não testar nada e o que nunca colar num assistente."
tags: ai, testing, qa, braziliandevs
canonical_url: https://tsvini.github.io/flowdesk/vida-de-qa/tutoriais/ia-nos-testes/
cover_image: https://tsvini.github.io/flowdesk/vida-de-qa/img/udemy_capa2.jpg
---

*Esse tutorial é baseado nos episódios 61 a 64 do meu curso Vida de QA.*

A IA é muito boa em começar: uma lista de casos de teste, um cenário em Gherkin, o resumo de um log de quatro mil linhas, em segundos. E é muito ruim em uma coisa: dizer que não sabe. Quando não tem a resposta, ela inventa uma, com a mesma confiança de quando acerta. Pro QA, isso muda o trabalho: você ganha velocidade, e ganha também uma coisa nova pra testar.

## Rascunho, não entrega

Pense na IA como um colega muito rápido, que leu muita coisa, mas nunca viu o seu sistema, nunca falou com o seu cliente e não sabe as regras do card. Como o time começa a usar?

- **A)** Proíbe por enquanto, até alguém provar que é seguro.
- **B)** Libera pra tudo, e quem quiser usa do jeito que achar melhor.
- **C)** Usa como rascunho: a IA começa, e uma pessoa confere tudo antes de virar entrega.

> **Ver a resposta**
>
> É a C. A A deixa o time mais lento que o resto do mercado, e as pessoas acabam usando escondido. A B é como subir código sem revisão: uma hora, uma invenção da IA chega no cliente. Com a C, você fica com a velocidade e com a responsabilidade.

Guarde essa frase: **o que você entrega é seu, não importa quem escreveu**.

## 1. Casos de teste da IA: leia com o card do lado

No curso, chega um card novo: foto pelo celular no chamado. As regras estão no card: só foto, JPG ou PNG, cada foto até 5 MB, no máximo três fotos por chamado, e a foto é opcional.

Pedem pra IA os casos de teste. Dois minutos depois chegam doze, bonitos, organizados e numerados. Dá vontade de copiar e colar direto no card. Antes de colar, procure três coisas:

- **Regra inventada.** A IA viu muito sistema parecido, e às vezes traz a regra de outro lugar. Um dos casos dizia que o sistema aceita vídeo de até 10 MB. O card não fala de vídeo. Outro dizia que a foto é cortada pra ficar quadrada. Também não está no card. Se ninguém marca, alguém vai abrir bug de uma coisa que nunca foi pedida.
- **Regra que ficou de fora.** Nenhum dos doze testava a quarta foto. Justo a regra das três fotos, onde o bug costuma morar.
- **Caso que confere a coisa errada:** passa e não prova nada.

Isso não quer dizer que a IA foi inútil. Os outros dez casos estavam certos, e a revisão economizou uma hora e meia. Quer dizer que a revisão é a parte que é sua.

## 2. O teste verde que não testa nada

Agora a IA escreveu um teste automatizado pra um bug antigo: o chamado que sai em dobro quando alguém clica duas vezes no botão de enviar. O teste roda: verde. Antes de aprovar qualquer teste, a pergunta é sempre a mesma: **ele fica vermelho com o bug?**

Com o bug ligado, o teste continua verde. Ele não pega o que diz que pega. O código, do jeito que a IA entregou:

`teste da IA (Cypress)`

```javascript
cy.get('.btn.nc-aviao').dblclick();
cy.wait(3000);
cy.get('.toast').should('exist');
```

Tem três problemas ali, e nenhum é erro de sintaxe:

1. **Espera fixa de três segundos.** Funciona numa máquina rápida e falha no pipeline num dia lento.
2. **Botão achado pela classe do estilo.** Se o design mudar, o teste quebra sem ter bug nenhum.
3. **Só confere que a mensagem existe.** Com o bug, a mensagem aparece do mesmo jeito. Ela existe com um chamado criado, e existe com dois.

O teste revisado tira a espera fixa, acha o botão pelo nome que a pessoa ouve e conta os chamados da lista: tinha dez, tem que ter onze, e não doze.

`ia.steps.js (revisado, trecho)`

```javascript
cy.findByRole('button', { name: nome }).dblclick();
cy.get('[data-test=toast-sucesso]').should('be.visible'); // sem espera fixa: o Cypress espera a mensagem

// a mensagem aparece com ou sem o bug: quem prova é a contagem
Then('só um chamado novo aparece na lista', () => {
  cy.abrir('chamados.html');
  cy.get('@antes').then((n) => {
    cy.get('[data-test=linha-chamado]').should(($l) => expect($l.length, `tinha ${n}, tem que ter ${n + 1}`).to.eq(n + 1));
  });
});
```

Com o bug ligado, o teste da IA fica verde e o revisado fica vermelho: apareceram doze. Sem o bug, os dois ficam verdes. A regra vale pra qualquer teste, escrito por quem for: se você nunca viu ele vermelho, você não sabe se ele funciona.

## 3. O que nunca vai pra IA

Um colega quer entender um erro do servidor. Ele copia o log inteiro pra colar no assistente de IA. No log tem o e-mail de uma cliente, o nome da escola dela e um token de acesso, ainda valendo.

Tudo que você cola numa IA sai da empresa. Vai pro servidor de outra empresa, e você não controla o que acontece depois. Então, antes de qualquer pedido, pergunte: tem alguma coisa aqui que não é minha pra compartilhar?

- **Dados pessoais de cliente:** nome, e-mail, telefone, documento. A Lei Geral de Proteção de Dados diz que eles só podem ser usados pro motivo que o cliente aceitou.
- **Senha, token, chave de acesso:** isso abre a porta do sistema pra quem tiver.
- **Código ou documento que a empresa não quer público:** se a regra da empresa diz que não pode, não pode.

Isso não quer dizer parar de usar. Quer dizer limpar antes. O e-mail vira `cliente@exemplo.com`, o token vira um texto qualquer. O erro continua o mesmo, e a IA ajuda do mesmo jeito. Leva dois minutos. E vale conferir com o líder qual é a regra da sua empresa: cada empresa decide o que pode e o que não pode. Na dúvida, pergunte antes.

## Resumindo

- A IA escreve o rascunho. Quem assina é você.
- Casos de teste da IA: procure regra inventada, regra que faltou e caso que não prova nada.
- Teste da IA: ligue o bug e rode. Se continuar verde, ele não testa o que diz que testa.
- Dado de cliente, senha e token nunca vão pra IA. Limpe antes de colar.

---

Se quiser continuar daqui, o tutorial também tá no meu site, com botão de copiar em cada código: https://tsvini.github.io/flowdesk/vida-de-qa/tutoriais/ia-nos-testes/?origem=devto

E lá tem os outros tutoriais grátis e os meus cursos (Cypress, Playwright e Vida de QA): https://tsvini.github.io/flowdesk/vida-de-qa/?origem=devto
