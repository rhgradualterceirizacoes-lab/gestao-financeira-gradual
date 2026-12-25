# Gestão Financeira 360° — Gradual & Corin

Sistema web de gestão financeira, contratual, fiscal, trabalhista e de **prestação de contas** dos contratos da Gradual Terceirização e da Corin (Vigilância Patrimonial / Apoio e Serviços). Substitui o controle manual feito na planilha *CHECKLIST PRESTAÇÃO DE CONTAS*.

Arquivo único (`index.html`), executado no navegador, sem instalação.

## Acesso (login)

Cada pessoa entra com o **próprio usuário e senha**, escolhendo a empresa: **Gradual**, **Corin** (Vigilância e Apoio) ou **Gradual e Corin** (visão consolidada).

- **Primeiro acesso:** cadastra-se o primeiro usuário da **Gerência** (nome, usuário e senha).
- **Usuários:** em **Configurações › Usuários e acesso**, somente a Gerência cadastra, edita, desativa ou exclui usuários. Cada usuário tem perfil **Gerência** ou **Administrativo**, e o Administrativo tem as empresas que pode acessar definidas pela Gerência. A Gerência pode ter mais de uma pessoa, cada uma com o seu usuário.
- **Senhas:** quem cadastra o usuário define uma senha provisória, e no primeiro login a pessoa é convidada a trocá-la. Cada um pode trocar a própria senha clicando no seu nome, no topo da tela. A Gerência pode redefinir a senha de qualquer usuário, mas ninguém vê senhas. Elas ficam guardadas apenas como hash com salt.
- **Permissões do Administrativo:** a Gerência escolhe os módulos liberados, se o Administrativo pode excluir registros e o tempo de inatividade para encerrar a sessão.
- **Auditoria:** entradas, saídas e alterações ficam no registro de alterações, com o nome de quem fez.

Este é um controle de acesso local para uso compartilhado do computador. Os dados continuam no navegador e não substituem a autenticação em servidor.

## Tela inicial (áreas)

Depois do login, o sistema mostra as áreas de trabalho: **Visão geral**, **Financeiro**, **Prestação de contas e pessoal**, **Gestão** e **Sistema**. Cada uma vem com um resumo (títulos em atraso, prestações atrasadas, notificações) e os módulos liberados para o usuário. Ao escolher uma área, o menu lateral passa a mostrar só os módulos dela. **Todas as áreas**, no topo do menu, ou um clique nas logos voltam à tela inicial.

## Como usar

1. Baixe o `index.html` e abra-o diretamente no **Chrome** ou **Edge** (duplo clique), ou use o site do GitHub Pages. Entre com um usuário da Gerência.
2. Em **Configurações › Importação**, envie a planilha `.xlsx`. Revise a prévia (nomes semelhantes, uniões, empresa de cada contrato, inconsistências) e confirme.
3. Em **Clientes e Contratos › Conferência**, atribua a empresa a cada contrato e confirme nomes semelhantes como distintos ou unifique.
4. Complete o cadastro dos contratos (CNPJ, valor mensal, dias de faturamento e vencimento, prazos) e ajuste **Regras e checklist** de cada cliente.
5. **Abra a competência** do mês: checklists e controle mensal são gerados a partir dos modelos, sem copiar status nem pagamentos.
6. Registre notas fiscais, contas a receber e a pagar, benefícios, folha, FGTS, DCTFWeb/INSS, certidões e rescisões. O botão de checklist desses módulos reflete os documentos na prestação de contas.
7. Marque os itens do checklist, anexe arquivos, gere o PDF ou o pacote documental e registre o envio com comprovante.
8. Acompanhe Dashboard, KPIs, DRE, Fluxo de Caixa, Calendário e Notificações. Exporte relatórios (Excel, CSV, PDF) e faça **backup JSON** periodicamente.

## Módulos

Dashboard Executivo · Empresas · Clientes e Contratos · Contas a Receber · Contas a Pagar · Fluxo de Caixa · Faturamento · Notas Fiscais · Prestação de Contas (acompanhamento, controle geral mensal, checklist por contrato) · Benefícios · Folha de Pagamento · FGTS · DCTFWeb e INSS · Certidões · Rescisões Trabalhistas · Gestão de Documentos · Calendário de Obrigações · DRE Gerencial · Indicadores de Desempenho · Relatórios · Plano de Ação (5W2H) · Central de Notificações · Configurações · Backup e Segurança.

## Banco de dados compartilhado (Firebase)

Com o Firebase configurado, todos os usuários acessam as mesmas informações, em tempo real. Sem ele, o sistema continua funcionando com os dados salvos só no navegador.

**Configuração (uma vez):**
1. Em https://console.firebase.google.com crie um projeto (o Google Analytics pode ficar desativado).
2. *Authentication › Começar › Método de login*: ative **E-mail/senha**.
3. *Firestore Database › Criar banco de dados*: local **southamerica-east1 (São Paulo)**, **modo de produção**.
4. *Firestore Database › Regras*: cole o conteúdo de [`firestore.rules`](firestore.rules) e clique em **Publicar**.
5. *Configurações do projeto › Seus apps › Web (</>)*: registre o app e copie o bloco `firebaseConfig` para `FIREBASE_CONFIG` em `src/cloud.js` (a apiKey do Firebase não é secreta; a proteção vem das regras).

**Primeiro uso:** a primeira pessoa a abrir o site cadastra o primeiro usuário da Gerência. Depois, em *Backup e Segurança*, o botão **Enviar os dados deste navegador para o banco compartilhado** copia os dados que estavam só naquele computador. A Gerência cadastra os demais usuários em *Configurações › Usuários e acesso*.

**Como funciona:**
- Login com usuário e senha pelo Firebase Authentication (o usuário vira `usuario@gestao360.app`; não é preciso e-mail real).
- Cada tabela fica em poucos documentos no Firestore (`d_<tabela>/s0…sN`), e cada registro é gravado de forma independente: duas pessoas alterando registros diferentes não se sobrescrevem. Isso também mantém o consumo dentro da cota gratuita (cerca de 150 leituras por acesso).
- Funciona sem internet por algum tempo: as alterações ficam guardadas e são enviadas quando a conexão volta.
- Os anexos (PDFs, comprovantes) ficam somente no computador de quem os enviou (plano gratuito, sem Firebase Storage).
- A senha de outro usuário não pode ser alterada pelo site: para dar uma nova senha, a Gerência exclui a conta no console do Firebase (*Authentication › Users*) e cria uma senha provisória em *Usuários e acesso*.
- As regras exigem usuário ativo para ler e gravar, e só a Gerência altera usuários e permissões. A restrição por empresa (Gradual/Corin) e por módulo é aplicada pelo sistema na tela.

## Estoque e Compras

Estoque único do grupo (uniformes, EPIs e materiais), com abas: Painel, Saldo e produtos, Movimentações, Compras e NFs, Controle de EPIs e Inventário.

- **Saldo** = última contagem do inventário + entradas − saídas lançadas depois dela. Produto sem inventário aparece como "Sem inventário" e não gera alerta de compra.
- **Compras e NFs**: NF de compra com vários itens entra no estoque e o sistema pergunta se gera a conta a pagar (fornecedor, valor e categoria preenchidos). Sugestão de compra = mínimo − saldo.
- **Controle de EPIs**: entrega por colaborador, próxima troca pela periodicidade do item (90 dias = 3 meses), termo assinado, alertas de vencido/urgente na Central de Notificações. A entrega pode baixar o estoque automaticamente.
- **Importação** (Configurações › Importação) da planilha de Gestão de Estoque: Cadastro Produtos, Estoque Principal (saldo guardado como referência para o inventário), Notas Fiscais, Movimentações e Controle EPIs, com prévia, inconsistências e reimportação sem duplicar.

## Gestão de Exames (base: SIGEO)

Exames ocupacionais (ASO) de Gradual e Corin, com as funções do SIGEO na identidade visual do site:

- **Painel**: 18 indicadores e 12 gráficos com filtros por tipo de data (solicitação, realização, ASO, faturamento), período, contrato, posto, função, tipo de ASO e clínica.
- **Encaminhamentos para ASO**: formulário oficial em 6 seções, com logo e nome da empresa do contrato (Gradual ou Corin), numeração anual própria por empresa, sugestão de exames do PCMSO da função, alerta de exame em aberto, impressão, PDF, duplicar e cancelar. Cada exame marcado vira um registro individual.
- **Gestão de exames**: status por exame (Solicitado, Agendado, Realizado, Não compareceu, Reagendado, Cancelado), datas de agendamento, realização e recebimento do ASO, atualização em lote e histórico.
- **Colaboradores**: CPF validado e sem duplicidade, histórico de função/posto/contrato, último ASO e próximo exame pela periodicidade PCMSO da função.
- **Controle de vencimentos**: vencidos, 7/15/30/60 dias, precisam de novo encaminhamento, solicitados não realizados, encaminhamentos expirados, ASOs não recebidos e pendências de configuração.
- **Financeiro das clínicas**: custos por agrupamento, a faturar, notas fiscais das clínicas, conciliação (cobrado e não realizado, divergência de valor, duplicidade, total da NF) e geração da conta a pagar com rateio por contrato.
- **Relatórios** (31) com exportação PDF, Excel, CSV e impressão; CPF mascarado. **Histórico** de todas as alterações.
- **Cadastros**: postos, funções (periodicidade e exames do PCMSO), tipos de ASO, exames, clínicas com tabela de preços. Contratos e clientes são os do cadastro do site.
- Controle administrativo: não armazena diagnósticos nem laudos clínicos.

## Importação da planilha financeira

Em **Configurações › Importação**, o sistema também aceita a planilha **Controle Financeiro e Fiscal** (abas Listagem, Lançamentos e Medições). O tipo de planilha é reconhecido automaticamente, e há uma prévia com conferência dos vínculos de contratos e um relatório de inconsistências. Cada aba vai para o seu lugar:

| Planilha | Sistema |
|---|---|
| Listagem › Empresas do grupo | Empresas (CNPJ) |
| Listagem › Contratos `CT-…` | Clientes e Contratos (código, CNPJ, serviço, valor mensal, vigência, vencimento, alíquotas, empresa). Os contratos já existentes são atualizados só nos campos vazios. |
| Listagem › Fornecedores `FORNEC-…` e centros de custo | Cadastro de fornecedores (sugestões em Contas a Pagar) |
| Listagem › Tipos de despesa e grupos | Categorias de Contas a Pagar e linhas da DRE |
| Listagem › Contas bancárias | Fluxo de Caixa › Contas bancárias |
| Lançamentos › Receita | Notas Fiscais + Contas a Receber (retenções ISS/INSS/IRRF/CSRF e recebimento) |
| Lançamentos › Despesa | Contas a Pagar (com pagamento) |
| Medições | Faturamento › Medições (medido × faturado) |

As abas de consulta (Dashboard, Receber e Pagar, Pagamentos Diários, Histórico, DRE) são recalculadas pelo sistema. Reimportar uma versão atualizada **não duplica** lançamentos: os registros já importados são atualizados. Lançamentos sem valor (ainda a faturar) não são importados e aparecem no relatório de inconsistências.

## Regras de importação

- Valores **VERDADEIRO** viram itens marcados e **FALSO** viram itens não marcados. Nenhum item é presumido como atrasado.
- Competências, CNPJs, datas e valores ausentes **não são inventados**. Ficam como campos pendentes.
- Os status da planilha são importados como “competência não informada”, salvo se você escolher uma competência.
- O FGTS da coluna “junho” é importado com o ano não informado, até confirmação.
- Nomes semelhantes (ex.: Trade Center, Trade Center Corin, Trade Center Vigilância/Apoio) são mantidos separados. A unificação é manual.
- A empresa só é atribuída por confirmação do usuário. O sistema exibe sugestões.

## Limitações da versão local

- Os dados ficam no **IndexedDB do navegador**, no computador em uso. Limpar dados do navegador, usar janela anônima ou outro computador resulta em base vazia. Faça backups.
- Na pré-visualização de apps ou em navegadores que bloqueiam armazenamento, o sistema funciona **só em memória** (aviso em vermelho), e os dados se perdem ao fechar.
- O login é local (por navegador). Não há sincronização entre usuários nem acesso simultâneo pela rede.
- O sistema **não envia** e-mails nem acessa portais. Ele gera mensagens para revisão e pacotes para envio manual.
- A emissão fiscal oficial exige integração com o emissor de NFS-e. Esta versão faz apenas o controle documental.
- Notificações aparecem somente com o sistema aberto.

### Dependências externas (requerem internet)

Carregadas de `cdn.jsdelivr.net` e Google Fonts: Chart.js, SheetJS, jsPDF + AutoTable, PDF-Lib, JSZip, Lucide e a fonte Poppins. Sem internet, cadastros, checklists, cálculos e backup continuam funcionando; gráficos, Excel, PDF e ícones ficam indisponíveis.

## Implantação corporativa (próximos passos)

- Substituir a camada `DB` (`src/core.js`, IndexedDB) por um adaptador Supabase/PostgreSQL ou API REST, mantendo as mesmas coleções.
- Autenticação real (Supabase Auth, SSO) e controle de acesso por empresa e perfil: Administrador, Diretoria, Gestor financeiro, Analista financeiro, Departamento pessoal, Operacional e Usuário de consulta.
- Armazenamento de arquivos em bucket privado, com URLs assinadas e trilha de auditoria no servidor.
- **LGPD:** os documentos trabalhistas contêm dados pessoais. Defina base legal, acesso mínimo, retenção e descarte, e registro das operações.

## Privacidade

Este repositório **não contém dados de clientes**. A planilha original não está incluída. Não faça commit de planilhas, backups JSON ou documentos com dados pessoais.

## Desenvolvimento

O código-fonte fica em `src/`. Para gerar o `index.html`:

```bash
python3 build.py
```

## Gestão Operacional

O sistema de gestão operacional (vistorias, ocorrências, eventos extras e solicitações) fica na pasta [`operacional/`](operacional/) e é publicado em https://rhgradualterceirizacoes-lab.github.io/gestao-financeira-gradual/operacional/. Usa o mesmo projeto Firebase, em coleções próprias (`op_*`); as regras dos dois sistemas estão juntas em [`firestore.rules`](firestore.rules).
