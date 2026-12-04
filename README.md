# Scatter And Sprout

Crie um aplicativo web para análise simples de dados tabulares. Ele é genérico, para qualquer área (biologia, química, farmacêutica, alimentos, processos industriais), então não deve assumir nomes de colunas nem o tema dos dados. Interface em português do Brasil. Todo o processamento acontece no navegador, sem backend e sem enviar os dados a nenhum servidor.

FLUXO
1. O usuário carrega um arquivo (.csv, .txt, .tsv) por clique ou arrastando, ou cola os dados em uma caixa de texto.
2. O app detecta automaticamente o formato e mostra uma prévia da tabela (primeiras 10 linhas).
3. O usuário escolhe as colunas do eixo X e do eixo Y.
4. O app plota os dados e, se o usuário quiser, ajusta uma regressão.

LEITURA DOS DADOS (detecção automática, com opção de o usuário corrigir)
- Separador de colunas: vírgula, ponto e vírgula, tabulação ou espaço.
- Separador decimal: ponto ou vírgula (ex.: 1,5 e 1.5 devem ser lidos como o mesmo número). Tratar também separador de milhar.
- Cabeçalho: detectar se a primeira linha é cabeçalho (texto em colunas que depois são numéricas). Se não houver, nomear as colunas como "Coluna 1", "Coluna 2" etc.
- Tipo de cada coluna: numérica, categórica ou vazia. Ignorar colunas vazias ou que sejam só numeração de linhas (como "rownames" ou "Unnamed: 0").
- Valores faltantes ("", NA, NaN, -, null) devem ser ignorados no gráfico, sem quebrar o app.
- Mostrar na prévia o que foi detectado (separador, decimal, cabeçalho) com controles para o usuário alterar manualmente se a detecção errar.
- Mostrar mensagens claras de erro (arquivo vazio, nenhuma coluna numérica etc.).

GRÁFICO
- Seletores de coluna X e coluna Y (apenas colunas numéricas).
- Gráfico de dispersão, com opção de ligar os pontos por linhas (alternável).
- Seletor opcional "Agrupar por", listando colunas categóricas ou com poucos valores distintos. Cada grupo vira uma série com cor própria e legenda. Sem seleção, uma única série.
- Escala linear ou logarítmica, separada para X e Y.
- Rótulos dos eixos com o nome das colunas, tooltip ao passar o mouse e zoom simples.
- Botão para baixar o gráfico como imagem PNG.

REGRESSÃO
- Seletor de modelo: nenhum, linear, polinomial (grau de 2 a 6 escolhido pelo usuário), exponencial (y = a·e^(bx)), potência (y = a·x^b) e logística (curva em S, 4 parâmetros).
- Mostrar a curva ajustada sobre os pontos, a equação com os parâmetros, o R² e o número de pontos usados.
- Se houver agrupamento, ajustar uma curva por grupo, com a mesma cor do grupo, e mostrar os resultados em uma tabela.
- Para os modelos não lineares, usar um algoritmo de ajuste (por exemplo Levenberg-Marquardt) com chutes iniciais automáticos. Se o ajuste não convergir, avisar o usuário em vez de mostrar um resultado errado.
- Em escala log, ignorar pontos com valor zero ou negativo e avisar quantos foram ignorados.
- Opção de mostrar um gráfico de resíduos.

DESIGN E TECNOLOGIA
- React com TypeScript, Tailwind e um componente de gráficos como Recharts ou Plotly. Usar PapaParse para a leitura de CSV.
- Layout limpo e responsivo: painel de configuração à esquerda (arquivo, colunas, agrupamento, escala, modelo) e gráfico à direita; no celular, empilhados.
- Incluir um botão "Carregar dados de exemplo" com uma tabela pequena embutida no código.

CRITÉRIOS DE ACEITE
- Um CSV com ponto e vírgula e vírgula decimal deve ser lido corretamente, sem configuração manual.
- Um arquivo com uma coluna de grupos (por exemplo, identificador de indivíduo) e uma de tempo e outra de concentração deve gerar uma curva por grupo.
- Um arquivo sem cabeçalho deve funcionar.
- Nenhum nome de coluna ou dataset específico pode estar escrito fixo no código.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://scatter-and-sprout.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/63c42cd5-39a2-50ee-a224-90a7a3d623e4).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
