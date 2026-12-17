import { classificar, preparar } from "./triagem.js";
const $ = (s) => document.querySelector(s);
const pct = (p) => (p > 0.995 && p < 1 ? "99" : Math.round(p * 100)) + "%";
const [modelo, { curva }] = await Promise.all([fetch("modelo.json").then((r) => r.json()).then(preparar), fetch("curva.json").then((r) => r.json())]);

const campo = $("#chamado");
for (const c of modelo.classes) $("#filas").insertAdjacentHTML("beforeend", `<li data-c="${c}"><i></i><span>${c} <b></b></span></li>`);
function triar() {
  const t = campo.value.trim();
  const r = classificar(modelo, "", t || "."), topo = r.ranking[0], humano = !t || r.humano;
  $("#palco").classList.toggle("humano", humano);
  $("#destino").textContent = humano ? "Triagem humana" : topo.categoria;
  $("#explica").textContent = !t ? "Escreva um chamado para começar." : humano
    ? `O palpite seria ${topo.categoria}, com ${pct(topo.prob)} de confiança. É menos que os ${pct(r.limiar)} exigidos, então uma pessoa decide.`
    : `${pct(topo.prob)} de confiança.${r.termos.length ? ` Pesaram mais: ${r.termos.slice(0, 3).map((x) => x.termo).join(", ")}.` : ""} O modelo roda aqui no navegador, e seu texto não é enviado.`;
  for (const { categoria, prob } of r.ranking) {
    const li = $(`[data-c=${categoria}]`);
    li.style.setProperty("--p", t ? prob : 0); li.querySelector("b").textContent = t ? pct(prob) : "";
  }
}
campo.addEventListener("input", triar);
campo.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); campo.blur(); } });
$("#f").onsubmit = (e) => e.preventDefault();
document.querySelectorAll(".tente button").forEach((b) => b.onclick = () => { campo.value = b.textContent; triar(); });
triar();

const lim = $("#lim");
const mostrar = () => {
  const v = +lim.value, [, cob, ac] = curva.reduce((a, b) => Math.abs(b[0] - v) < Math.abs(a[0] - v) ? b : a);
  $("#limv").textContent = pct(v); $("#cob").textContent = pct(cob); $("#ac").textContent = ac == null ? "–" : pct(ac);
};
lim.oninput = mostrar; mostrar();

document.documentElement.classList.add("js");
const obs = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("ok"); obs.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
document.querySelectorAll(".bloco").forEach((s) => s.querySelectorAll("h2,.texto p,.passos>div,.barras div,.achados>div,.limiar,.linha li,figure,.nota,.intro").forEach((el, i) => { el.classList.add("surge"); el.style.setProperty("--i", Math.min(i % 7, 6)); obs.observe(el); }));
