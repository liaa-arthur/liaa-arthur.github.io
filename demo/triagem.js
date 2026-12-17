// TriagemTI no navegador: mesma conta do scikit-learn (TF-IDF + regressão logística), sem servidor.
// O texto digitado não sai da máquina de quem usa.
const RE_EMAIL = /[\p{L}\p{N}_.+-]+@[\p{L}\p{N}_-]+\.[\p{L}\p{N}_.]+/gu;
const RE_CPF = /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g;
const RE_FONE = /\(?\b\d{2}\)?\s?9?\d{4}-?\d{4}\b/g;
const RE_MATRICULA = /\b\d{6,12}\b/g;

export const anonimizar = (t) => t.replace(RE_EMAIL, "[EMAIL]").replace(RE_CPF, "[CPF]")
  .replace(RE_FONE, "[TELEFONE]").replace(RE_MATRICULA, "[NUMERO]");

// O modelo não lê os marcadores: "[EMAIL]" viraria a palavra "email" e puxaria o chamado para a fila EMAIL.
const semMarcadores = (t) => t.replace(/\[(EMAIL|CPF|TELEFONE|NUMERO)\]/g, " ");

const limpar = (t) => t.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "");

function palavras(t) {
  const u = limpar(t).match(/[\p{L}\p{N}_]{2,}/gu) || [];
  return u.concat(u.slice(1).map((p, i) => `${u[i]} ${p}`));
}

function caracteres(t) {
  const saida = [];
  for (const p of limpar(t).split(/\s+/).filter(Boolean)) {
    const w = [...` ${p} `];
    for (let n = 2; n <= 5; n++) {
      let i = 0;
      saida.push(w.slice(0, n).join(""));
      while (i + n < w.length) saida.push(w.slice(++i, i + n).join(""));
      if (i === 0) break;
    }
  }
  return saida;
}

export function preparar(modelo) {
  for (const parte of Object.values(modelo.partes)) parte.indice = new Map(parte.termos.map((t, i) => [t, i]));
  return modelo;
}

export function classificar(modelo, assunto, descricao) {
  const texto = anonimizar(`${assunto} . ${descricao}`);
  const lido = semMarcadores(texto);
  const k = modelo.classes.length;
  const z = modelo.intercepto.slice();
  const contrib = [];
  for (const [nome, extrair] of [["pal", palavras], ["car", caracteres]]) {
    const { indice, idf, pesos } = modelo.partes[nome];
    const tf = new Map();
    for (const t of extrair(lido)) if (indice.has(t)) tf.set(t, (tf.get(t) || 0) + 1);
    const v = [...tf].map(([t, n]) => [t, (1 + Math.log(n)) * idf[indice.get(t)]]);
    const norma = Math.hypot(...v.map(([, x]) => x)) || 1;
    for (const [t, x] of v) {
      const linha = indice.get(t) * k;
      const c = [];
      for (let j = 0; j < k; j++) { c.push((x / norma) * pesos[linha + j] * modelo.escala); z[j] += c[j]; }
      if (nome === "pal") contrib.push([t, c]);
    }
  }
  const max = Math.max(...z);
  const e = z.map((x) => Math.exp(x - max));
  const soma = e.reduce((a, b) => a + b, 0);
  const ranking = modelo.classes.map((c, i) => ({ categoria: c, prob: e[i] / soma, i })).sort((a, b) => b.prob - a.prob);
  const topo = ranking[0];
  const termos = contrib.map(([t, c]) => ({ termo: t, peso: c[topo.i] })).filter((x) => x.peso > 0.05)
    .sort((a, b) => b.peso - a.peso).slice(0, 5);
  return { texto, ranking, termos, limiar: modelo.limiar, humano: topo.prob < modelo.limiar };
}
