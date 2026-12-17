---
title: "Como montar um plano de testes: caminho feliz, negativos e valor limite"
published: true
description: "Um plano de testes de verdade, cenário por cenário: o que testar, como escrever o esperado e como testar a borda de cada regra."
tags: testing, qa, braziliandevs, beginners
canonical_url: https://tsvini.github.io/flowdesk/vida-de-qa/tutoriais/plano-de-testes/
cover_image: https://tsvini.github.io/flowdesk/vida-de-qa/img/udemy_capa2.jpg
---

*Esse tutorial é baseado nos episódios 3 e 4 do meu curso Vida de QA.*

Antes de abrir o sistema, todo QA precisa responder uma pergunta: o que, exatamente, eu vou testar? O plano de testes é essa resposta por escrito. Cada cenário tem passos, resultado esperado e as regras que ele cobre.

## O exemplo: criar um chamado

No curso, o sistema é o FlowDesk, um sistema de chamados de suporte. O card da vez é o de criar chamado. O título e a descrição são obrigatórios, o título vai até 100 caracteres e o anexo pode ter até 5 MB, só em PDF, PNG ou JPG. Quando dá certo, aparece uma mensagem de sucesso e o chamado fica com status Aberto.

Com as regras na mão, o plano sai em quatro passos.

## 1. Comece pelo caminho feliz

O caminho feliz é o usuário fazendo tudo certo. Cenário 1: criar chamado com sucesso. Os passos, um por linha:

1. Abrir a tela Novo chamado.
2. Preencher título e descrição.
3. Clicar em Criar chamado.

Cuidado com passo que pula etapa. "Preencher o formulário e criar" parece suficiente, mas preencher com o quê? Quem for repetir o teste precisa saber exatamente o que fazer.

O resultado esperado também tem que ser específico: aparece a mensagem de sucesso, abre a tela do chamado e o chamado fica com status Aberto.

## 2. Agora os cenários negativos

Testar só o caminho feliz é um erro que muita gente comete. Na vida real, o usuário esquece campo, erra e passa do limite. O cenário negativo é o usuário fazendo algo errado, e o sistema reagindo do jeito certo.

O mais óbvio: criar chamado sem título. E aqui aparece um erro clássico no resultado esperado: "deve dar erro". Que erro? Onde? Fica assim:

`cenário 2`

```text
Nome: criar chamado sem título
Tipo: negativo
Passos:
  1. Abrir a tela Novo chamado
  2. Deixar o título vazio e preencher a descrição
  3. Clicar em Criar chamado
Resultado esperado: aparece "Título é obrigatório" e o chamado não é criado
```

Quanto mais específico, menos dúvida na hora de executar.

Outro erro comum é juntar dois testes num cenário só, sem título e sem descrição ao mesmo tempo. Se falhar, qual dos dois falhou? Então separe: um cenário sem título e outro sem descrição, que espera "Descrição é obrigatória".

## 3. Teste a borda: valor limite

O título vai até 100 caracteres. Como você testaria esse limite?

- **A)** Digitar um título com 50 caracteres.
- **B)** Testar com 100 e com 101.
- **C)** Colar um texto de 500 caracteres.

> **Ver a resposta**
>
> É a B. Isso se chama valor limite: testar exatamente na borda, e logo depois dela. Cinquenta nem chega perto da borda, e quinhentos passa direto por ela.

Na prática, viram dois cenários. O cenário 4 usa um título com exatamente 100 caracteres, e o chamado tem que ser criado. No cenário 5, com os 100 caracteres no campo, você tenta digitar mais uma letra, e o campo tem que parar em 100.

A mesma ideia vale pro anexo, que tem limite de 5 MB:

- **Cenário 6:** um PDF de exatamente 5 MB. Tem que aceitar.
- **Cenário 7:** um arquivo de 5,1 MB. Tem que recusar, com um aviso do limite.
- **Cenário 8:** um arquivo .exe. Tem que recusar, porque o card só aceita PDF, PNG e JPG.

## 4. Confira a cobertura

Com oito cenários, cada regra do card tem pelo menos um cenário cobrindo. Isso se chama cobertura. Regra sem cenário é regra sem teste.

Uma dica que ajuda: em cada cenário, anote quais regras ele cobre. O caminho feliz, por exemplo, cobre duas de uma vez: a mensagem de sucesso e o status Aberto. Assim fica fácil ver qual regra ainda está descoberta.

## O cenário que ninguém escreveu

Cobrir as regras é o mínimo, não o máximo. Um QA também pensa no que ninguém escreveu. E se o título for só espaços em branco?

Não está em nenhuma regra, e é exatamente o tipo de coisa que vira bug. Ele entra no plano como cenário 9, sem regra marcada. E isso não é erro do seu plano: é uma pergunta pro product owner. No curso, esse cenário vira o primeiro bug que o aluno reporta.

## Resumindo

- Caminho feliz primeiro, com passos que não pulam etapa.
- Cenários negativos com a mensagem exata no esperado, um teste por cenário.
- Valor limite: na borda e logo depois dela.
- Toda regra com pelo menos um cenário, e um olhar pro que ninguém escreveu.

Com o plano pronto, o próximo passo é escrever esses cenários em Gherkin, o formato que o time inteiro entende.

---

Se quiser continuar daqui, o tutorial também tá no meu site, com botão de copiar em cada código: https://tsvini.github.io/flowdesk/vida-de-qa/tutoriais/plano-de-testes/?origem=devto

E lá tem os outros tutoriais grátis e os meus cursos (Cypress, Playwright e Vida de QA): https://tsvini.github.io/flowdesk/vida-de-qa/?origem=devto
