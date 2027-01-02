// Tema (25 Aralık 2026, kullanıcının isteği): Lacivert (varsayılan) ya da Atlas Grafit. Seçim Sözlük sayfasının üstündedir ve bu tarayıcıda
// saklanır. Sayfa boyanmadan önce uygulansın diye <head>'de, stil.css'ten önce yüklenir; renkler stil.css'in başındadır.
(() => {
  const ANAHTAR = "kedi-tema", TEMALAR = ["lacivert", "atlas-grafit"];
  const kok = document.documentElement;
  const oku = () => {
    try {
      const t = localStorage.getItem(ANAHTAR);
      if (t === "grafit") return "atlas-grafit";               // aynı gün kaldırılan gümüş vurgulu Grafit'i seçmiş tarayıcı
      return TEMALAR.includes(t) ? t : TEMALAR[0];
    } catch { return TEMALAR[0]; }
  };
  const uygula = (t) => { kok.dataset.tema = t; };
  uygula(oku());

  // Grafik kitaplığına verilen renkler (tuval CSS değişkeni okumaz). kediRenk("--panel"): temanın değişkeni;
  // kediRenk("#26324c"): lacivert ton, Atlas Grafit'te aynı parlaklıkta gri; kediRenk("rgba(38,166,154,.45)", "--al-ton"): tema bu
  // değişkeni tanımlıyorsa onun rengi aynı saydamlıkla, yoksa yazılan renk.
  window.kediRenk = (r, degisken) => {
    const stil = getComputedStyle(kok);
    const tema = degisken && stil.getPropertyValue(degisken).trim();
    if (degisken && !tema) return r;
    if (tema) {
      const saydam = r.startsWith("#") ? 1 : Number(r.match(/[\d.]+/g)[3] ?? 1);
      return `rgba(${[1, 3, 5].map((i) => parseInt(tema.slice(i, i + 2), 16)).join(", ")}, ${saydam})`;
    }
    if (r.startsWith("--")) return stil.getPropertyValue(r).trim();
    const k = Number(stil.getPropertyValue("--doygun") || 1);
    if (!(k < 1)) return r;
    const s = r.startsWith("#") ? [1, 3, 5].map((i) => parseInt(r.slice(i, i + 2), 16)) : r.match(/[\d.]+/g).map(Number);
    const dogrusal = s.slice(0, 3).map((x) => (x / 255) ** 2.2);
    const gri = 255 * (.2126 * dogrusal[0] + .7152 * dogrusal[1] + .0722 * dogrusal[2]) ** (1 / 2.2);
    return `rgba(${s.slice(0, 3).map((x) => Math.round(gri + (x - gri) * k)).join(", ")}, ${s[3] ?? 1})`;
  };

  const isaretle = () => document.querySelectorAll('input[name="tema"]').forEach((g) => { g.checked = g.value === kok.dataset.tema; });
  document.addEventListener("DOMContentLoaded", isaretle);
  document.addEventListener("change", (e) => {
    if (e.target.name !== "tema") return;
    uygula(e.target.value);
    try { localStorage.setItem(ANAHTAR, e.target.value); } catch { /* tarayıcı saklamaya izin vermiyor: yalnız bu sayfada kalır */ }
  });
  // Açık öbür sekmeler de değişir; grafiği olan sayfa yeniden yüklenir (tuvalin renkleri açılışta verilir)
  window.addEventListener("storage", (e) => {
    if (e.key !== ANAHTAR && e.key !== null) return;
    uygula(oku()); isaretle();
    if (document.querySelector(".tv-lightweight-charts")) location.reload();
  });
})();
