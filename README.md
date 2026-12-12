# Gestão Financeira 360° — Gradual & Corin

Sistema web de gestão financeira, contratual, fiscal, trabalhista e de **prestação de contas** dos contratos da Gradual Terceirização e da Corin (Vigilância Patrimonial / Apoio e Serviços). Substitui o controle manual feito na planilha *CHECKLIST PRESTAÇÃO DE CONTAS*.

Arquivo único (`index.html`), executado no navegador, sem instalação.

## Acesso (login)

Ao abrir, o sistema pede:

- **Empresa:** Gradual, Corin (Vigilância e Apoio) ou Gradual e Corin (visão consolidada).
- **Perfil:** **Gerência** ou **Administrativo**.
- **Senha.**

No **primeiro acesso**, define-se a senha da Gerência. Em **Configurações › Acesso e senhas**, somente a Gerência:

- cadastra, troca ou bloqueia a senha do Administrativo;
- escolhe quais empresas e módulos o Administrativo pode acessar, e se ele pode excluir registros;
- define o tempo de inatividade para encerrar a sessão.

As senhas são guardadas apenas como hash com salt. Os acessos (entrada e saída) ficam no registro de alterações. Este é um controle de acesso local para uso compartilhado do computador: os dados continuam no navegador e não substituem a autenticação em servidor.

## Como usar

1. Baixe o `index.html` e abra-o diretamente no **Chrome** ou **Edge** (duplo clique), ou use o site do GitHub Pages. Entre como Gerência.
2. Em **Configurações › Importação**, envie a planilha `.xlsx`. Revise a prévia (nomes semelhantes, uniões, empresa de cada contrato, inconsistências) e confirme.
3. Em **Clientes e Contratos › Conferência**, atribua a empresa a cada contrato e confirme nomes semelhantes como distintos ou unifique.
4. Complete o cadastro dos contratos (CNPJ, valor mensal, dias de faturamento e vencimento, prazos) e ajuste **Regras e checklist** de cada cliente.
5. **Abra a competência** do mês: checklists e controle mensal são gerados a partir dos modelos, sem copiar status nem pagamentos.
6. Registre notas fiscais, contas a receber e a pagar, benefícios, folha, FGTS, DCTFWeb/INSS, certidões e rescisões. O botão de checklist desses módulos reflete os documentos na prestação de contas.
7. Marque os itens do checklist, anexe arquivos, gere o PDF ou o pacote documental e registre o envio com comprovante.
8. Acompanhe Dashboard, KPIs, DRE, Fluxo de Caixa, Calendário e Notificações. Exporte relatórios (Excel, CSV, PDF) e faça **backup JSON** periodicamente.

## Módulos

Dashboard Executivo · Empresas · Clientes e Contratos · Contas a Receber · Contas a Pagar · Fluxo de Caixa · Faturamento · Notas Fiscais · Prestação de Contas (acompanhamento, controle geral mensal, checklist por contrato) · Benefícios · Folha de Pagamento · FGTS · DCTFWeb e INSS · Certidões · Rescisões Trabalhistas · Gestão de Documentos · Calendário de Obrigações · DRE Gerencial · Indicadores de Desempenho · Relatórios · Plano de Ação (5W2H) · Central de Notificações · Configurações · Backup e Segurança.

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
