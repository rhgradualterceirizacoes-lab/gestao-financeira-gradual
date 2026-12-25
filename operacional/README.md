# Gestão Operacional — Gradual & Corin

Sistema web de gestão operacional dos contratos da Gradual Terceirização e da CORIN Vigilância: vistorias com check-in por GPS e checklist com fotos por item, ocorrências, eventos extras, solicitações, verificação pelo Master, painel de indicadores, metas e relatórios em PDF e CSV.

Arquivo único (`operacional/index.html`), publicado no GitHub Pages em https://rhgradualterceirizacoes-lab.github.io/gestao-financeira-gradual/operacional/. Usa o mesmo projeto Firebase da Gestão Financeira 360° (`gestao-gradual-corin`).

## Antes do primeiro uso: publicar as regras do Firebase

1. Abra o [console do Firebase](https://console.firebase.google.com/project/gestao-gradual-corin/firestore/rules) › **Firestore Database › Regras**.
2. Substitua o conteúdo pelo arquivo [`firestore.rules`](../firestore.rules) da raiz deste repositório e clique em **Publicar**.

O arquivo é compartilhado pelos dois sistemas: traz as regras da Gestão Financeira **sem alteração** e acrescenta, no final, o bloco da Gestão Operacional (coleções `op_*`). Se as regras da Financeira tiverem mudado desde então, mantenha as atuais e cole apenas o bloco "GESTÃO OPERACIONAL".

## Acesso

- **Primeiro acesso:** a primeira pessoa a abrir o site cadastra o usuário **Master**. Quem já usa a Gestão Financeira pode usar o mesmo usuário e senha.
- **Usuários:** o Master cadastra cada pessoa em **Cadastros › Usuários e acessos**, com usuário, senha provisória, perfil (Master, Supervisor ou Colaborador) e carteira de contratos.
- **Senha:** cada um troca a própria senha clicando no seu nome, no topo da tela. Ninguém vê senhas; elas ficam só no Firebase Authentication. Se alguém esquecer a senha, o Master cria um novo acesso para a pessoa.
- Os perfis do app operacional são separados dos perfis da Financeira: ter acesso a um não dá acesso ao outro.

## Onde ficam os dados

| Coleção | Conteúdo |
|---|---|
| `op_meta` | Indica quem é o Master principal |
| `op_usuarios` | Perfis, carteira de contratos e situação |
| `op_cadastros` | Contratos, empresas, funções e checklists |
| `op_registros` | Vistorias, ocorrências, eventos extras e solicitações |
| `op_pontos` | Pontos de check-in aguardando confirmação |
| `op_metas` | Metas mensais |
| `op_fotos` | Fotos comprimidas (até ~1 MB cada) |

## Limites do plano gratuito (Spark)

- **Fotos:** são comprimidas no celular (lado maior até 1600 px) e guardadas no próprio Firestore, sem Firebase Storage. Cabem cerca de 4 a 6 mil fotos no 1 GB gratuito.
- **Vídeos:** não são aceitos nesta versão, porque não cabem no banco gratuito.
- **Leituras:** o plano gratuito permite 50 mil leituras por dia. Cada abertura do app lê os registros mais recentes (até 1.000) e cada foto exibida conta como uma leitura.

## GPS

O check-in valida a visita a até 30 m do ponto do contrato. O site precisa ser aberto por `https://` (o GitHub Pages já é) e o navegador pede permissão de localização na primeira vez.
