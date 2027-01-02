// Hisse grafiğinde elle çizim (kullanıcının isteği, 25 Aralık 2026): "Alt panel"in sağındaki Yükseliş ve Çizgi düğmeleri.
// Yükseliş: ilk tıklama başlangıç noktası; oradan yalnız dik yukarı ya da aşağı bir ok çıkar, imleci izler ve aradaki kâr ya da zararı
// yüzdeyle yazar; ikinci tıklama oku sabitler. Çizgi: tıklanan fiyata yatay çizgi. Her çizim kendi ×'iyle silinir. Çizimler veritabanında
// (cekirdek/cizim.py), silinene kadar o hissede kalır; yalnız görüntüdür, karar puanını ve hesapları etkilemez. Telefonda (dar ekran ve telefon
// kopyası) çizimler görünür ama çizilemez ve silinemez (kullanıcının kararı); düğmeleri stil.css → .yalniz-bilgisayar gizler.

const CIZIM_DEPOSU = `cizimler.${kod}`;     // ilk sürüm tarayıcıda saklıyordu; burada kalan çizimler sayfa açılınca veritabanına geçer
const cizilebilir = () => !window.kediYayin && !telefonMu();
const CIZGI_RENGI = kediRenk("--altin"), CIZIM_ZEMINI = kediRenk("--panel-2"), CIZIM_SOLUGU = kediRenk("--soluk");
const ARAC_IPUCU = { yukselis: "Başlangıç noktasına tıkla", cizgi: "Çizginin geçeceği fiyata tıkla" };
// {tur: "cizgi", fiyat} ya da {tur: "yukselis", fiyat, son, t: başlangıç barının saniyesi, ek: son bardan kaç bar sağda}
const cizimGecerli = (c) => sonlu(c?.fiyat) && (c.tur === "cizgi" || (c.tur === "yukselis" && sonlu(c.son) && sonlu(c.t)));
let cizimler = window.kediYayin ? [] : grafikDepoOku(CIZIM_DEPOSU, []).filter(cizimGecerli);
let cizimSunucuda = false, cizimKaydi = Promise.resolve();      // kayıtlar birbirini beklesin: en son hâl kalır
let seciliArac = null, taslak = null;      // taslak: başlangıcı konmuş, daha sabitlenmemiş ok
let fiyatCizgileri = [], silKutulari = [];  // silKutulari: son çizimdeki ×'lerin yeri [{c, x, y, boy}]

const barSaniyesi = (t) => (typeof t === "string" ? Date.parse(t) / 1000 : t);
// Okun barı: o andaki ya da ondan önceki son bar. Günlükte çizilen ok 4 saatlikte o günün ilk barına oturur. Veri o güne uzanmıyorsa null.
function cizimBari(c) {
  const gun = (s) => Math.floor(s / 86400), n = mumZamanlari.length;
  let i = mumZamanlari.findLastIndex((t) => barSaniyesi(t) <= c.t);
  if (i + 1 < n && gun(barSaniyesi(mumZamanlari[i + 1])) === gun(c.t) && (i < 0 || gun(barSaniyesi(mumZamanlari[i])) !== gun(c.t))) i++;
  return i < 0 ? null : i + (c.ek || 0);
}

function silIsaretiCiz(ctx, c, x, y) {
  silKutulari.push({ c, x, y, boy: 12 });
  ctx.strokeStyle = CIZIM_SOLUGU;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x - 3.5, y - 3.5); ctx.lineTo(x + 3.5, y + 3.5);
  ctx.moveTo(x + 3.5, y - 3.5); ctx.lineTo(x - 3.5, y + 3.5);
  ctx.stroke();
}

function kutuCiz(ctx, x, y, en, boy, kenar) {
  ctx.beginPath();
  ctx.roundRect(x, y, en, boy, 7);
  ctx.fillStyle = CIZIM_ZEMINI;
  ctx.fill();
  ctx.strokeStyle = kenar;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function okCiz(ctx, g, c) {
  const bar = cizimBari(c), x = bar === null ? null : g.x(bar), y0 = g.y(c.fiyat), y1 = g.y(c.son);
  if (x === null || y0 === null || y1 === null) return;
  const oran = c.son / c.fiyat - 1, renk = oran < 0 ? RENK.sat : RENK.al, yon = Math.sign(y1 - y0);
  ctx.strokeStyle = ctx.fillStyle = renk;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y0, 3.5, 0, 2 * Math.PI);
  ctx.fill();
  if (Math.abs(y1 - y0) < 3) return;                         // başlangıç kondu, ok daha uzamadı
  const uc = Math.min(9, Math.abs(y1 - y0));
  ctx.beginPath();
  ctx.moveTo(x, y0); ctx.lineTo(x, y1 - yon * uc * 0.7);
  ctx.moveTo(x - 14, y0); ctx.lineTo(x + 14, y0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y1); ctx.lineTo(x - 6, y1 - yon * uc); ctx.lineTo(x + 6, y1 - yon * uc);
  ctx.fill();
  const ust = `${oran < 0 ? "Zarar" : "Kâr"} ${yuzde(oran)}`, alt = `${sayi(c.fiyat)} → ${sayi(c.son)}`, silinir = c !== taslak && cizilebilir();
  ctx.font = "700 13px Inter, Segoe UI, sans-serif";
  const enUst = ctx.measureText(ust).width;
  ctx.font = "11px Inter, Segoe UI, sans-serif";
  const en = Math.max(enUst + (silinir ? 22 : 0), ctx.measureText(alt).width) + 18, boy = 40;
  const kx = x + 14 + en > g.genislik ? x - 14 - en : x + 14;                       // sağa sığmazsa okun soluna
  const ky = Math.max(4, Math.min(g.yukseklik - boy - 4, y1 - (yon < 0 ? 6 : boy - 6)));
  kutuCiz(ctx, kx, ky, en, boy, renk);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = "700 13px Inter, Segoe UI, sans-serif";
  ctx.fillStyle = renk;
  ctx.fillText(ust, kx + 9, ky + 17);
  yaziCiz(ctx, alt, kx + 9, ky + 32, CIZIM_SOLUGU, 11, "left", "alphabetic");
  if (silinir) silIsaretiCiz(ctx, c, kx + en - 13, ky + 12);
}

class ElCizimi extends CizimKatmani {
  attached(p) { super.attached(p); this.yenile = p.requestUpdate; }
  hitTest(x, y) { return !seciliArac && silinecek({ x, y }) ? { externalId: "cizim-sil", cursorStyle: "pointer", zOrder: "top" } : null; }
}
const elCizimi = new ElCizimi([], [(ctx, g) => {
  silKutulari = [];
  for (const c of cizimler) {
    if (c.tur === "yukselis") { okCiz(ctx, g, c); continue; }
    const y = g.y(c.fiyat);                                   // çizginin kendisi ve eksendeki fiyatı: fiyatCizgileri
    if (y === null || y < 0 || y > g.yukseklik || !cizilebilir()) continue;
    kutuCiz(ctx, 8, y - 10, 20, 20, CIZGI_RENGI);
    silIsaretiCiz(ctx, c, 18, y);
  }
  if (taslak) okCiz(ctx, g, taslak);
}]);
const silinecek = (p) => silKutulari.find((k) => Math.abs(p.x - k.x) <= k.boy && Math.abs(p.y - k.y) <= k.boy)?.c;
mumSerisi.attachPrimitive(elCizimi);

document.querySelector(".tv-alt-panel").insertAdjacentHTML("afterend", `<div class="yalniz-bilgisayar"><span class="tv-ayrac" aria-hidden="true"></span>
  <button type="button" class="tv-dugme" data-arac="yukselis" aria-pressed="false" title="Tıkladığın noktadan dik yukarı ya da aşağı ok: aradaki kâr ya da zararı yüzdeyle gösterir">${cizgiIkon("dikey_ok", 16)}Yükseliş</button>
  <button type="button" class="tv-dugme" data-arac="cizgi" aria-pressed="false" title="Tıkladığın fiyata yatay çizgi">${cizgiIkon("eksi", 16)}Çizgi</button>
  <button type="button" class="tv-dugme soluk" id="cizim-temizle" title="Bu hissenin bütün çizimlerini siler" hidden>Çizimleri sil</button></div>`);
grafikKutusu.insertAdjacentHTML("beforeend", '<div class="cizim-ipucu" id="cizim-ipucu" aria-live="polite" hidden></div>');

function cizimIpucu(metin) {
  const k = document.getElementById("cizim-ipucu");
  k.textContent = metin;
  k.hidden = !metin;
}
function cizimleriKaydet() {
  if (!cizimSunucuda) { grafikDepoYaz(CIZIM_DEPOSU, cizimler); return; }
  const govde = JSON.stringify({ cizimler });
  cizimKaydi = cizimKaydi
    .then(() => getir(`/api/cizimler/${encodeURIComponent(kod)}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: govde }))
    .then(() => { try { localStorage.removeItem(GRAFIK_DEPO_ONEKI + CIZIM_DEPOSU); } catch { /* depolama kapalı */ } })
    .catch(() => cizimIpucu("Çizimler kaydedilemedi: sayfayı yenileyip yeniden dene"));
}

function cizimleriGuncelle(kaydet = false) {
  for (const c of fiyatCizgileri) mumSerisi.removePriceLine(c);
  fiyatCizgileri = cizimler.filter((c) => c.tur === "cizgi").map((c) => mumSerisi.createPriceLine({ price: c.fiyat, color: CIZGI_RENGI, lineWidth: 2,
    lineStyle: LW.LineStyle.Solid, axisLabelVisible: true, title: "" }));
  document.getElementById("cizim-temizle").hidden = !cizimler.length;
  if (kaydet) cizimleriKaydet();
  elCizimi.yenile?.();
}

function aracSec(arac) {
  [seciliArac, taslak] = [arac, null];
  document.querySelectorAll("[data-arac]").forEach((d) => d.setAttribute("aria-pressed", d.dataset.arac === arac));
  grafikKutusu.classList.toggle("cizim-acik", !!arac);
  cizimIpucu(ARAC_IPUCU[arac] || "");
  if (arac && typeof isaretlemeModuAyarla === "function") isaretlemeModuAyarla(false);      // aynı tıklama iki işe yaramasın
  elCizimi.yenile?.();
}

// Tıklama kütüphaneden değil doğrudan dinlenir: kütüphane yarım saniye içindeki ikinci tıklamayı çift tıklama sayıp yutuyor.
// Fiyat panelindeki nokta; panel dışında (alt paneller, eksenler) null.
function fiyatNoktasi(e) {
  const k = grafik.panes()[0].getHTMLElement().getBoundingClientRect(), x = e.clientX - k.left, y = e.clientY - k.top;
  if (x < 0 || y < 0 || y > k.height || x > grafik.timeScale().width() || !mumZamanlari.length) return null;
  const f = mumSerisi.coordinateToPrice(y);
  return f > 0 ? { x, y, fiyat: Math.round(f * 100) / 100 } : null;
}
function cizimTikla(p) {
  if (!seciliArac) {
    const c = silinecek(p);
    if (c) { cizimler = cizimler.filter((x) => x !== c); cizimleriGuncelle(true); }
    return;
  }
  if (seciliArac === "yukselis" && !taslak) {
    const n = mumZamanlari.length, bar = Math.max(0, Math.round(grafik.timeScale().coordinateToLogical(p.x))), i = Math.min(bar, n - 1);
    taslak = { tur: "yukselis", fiyat: p.fiyat, son: p.fiyat, t: barSaniyesi(mumZamanlari[i]), ek: bar - i };
    cizimIpucu("Yukarı ya da aşağı git, bitirmek için yeniden tıkla");
    elCizimi.yenile?.();
    return;
  }
  if (taslak) {
    if (Math.abs(p.y - mumSerisi.priceToCoordinate(taslak.fiyat)) < 3) return;             // aynı yere çift tıklama oku bitirmesin
    cizimler.push({ ...taslak, son: p.fiyat });
  } else cizimler.push({ tur: "cizgi", fiyat: p.fiyat });
  aracSec(null);
  cizimleriGuncelle(true);
}
let basilan = null;                                           // basılıp sürüklenirse tıklama değil, grafiği kaydırmadır
grafikKutusu.addEventListener("pointerdown", (e) => { basilan = e.button || e.target.closest("button, a") ? null : { x: e.clientX, y: e.clientY }; });
grafikKutusu.addEventListener("pointerup", (e) => {
  const p = basilan && Math.hypot(e.clientX - basilan.x, e.clientY - basilan.y) < 6 ? fiyatNoktasi(e) : null;
  basilan = null;
  if (p) cizimTikla(p);
});
grafikKutusu.addEventListener("pointermove", (e) => {
  const p = taslak && fiyatNoktasi(e);
  if (!p) return;
  taslak.son = p.fiyat;
  elCizimi.yenile?.();
});

document.querySelectorAll("[data-arac]").forEach((d) => d.addEventListener("click", () => aracSec(seciliArac === d.dataset.arac ? null : d.dataset.arac)));
document.getElementById("cizim-temizle").addEventListener("click", () => {
  if (!confirm(`${kod} grafiğindeki ${cizimler.length} çizimin hepsi silinsin mi? Telefondan da kalkar.`)) return;
  cizimler = [];
  aracSec(null);
  cizimleriGuncelle(true);
});
document.getElementById("isaretle").addEventListener("click", () => aracSec(null));
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && seciliArac) aracSec(null); });
cizimleriGuncelle();
getir("/api/cizimler").then((v) => {
  const yerel = cizimler;                                     // tarayıcıda kalanlar ve yanıt gelmeden çizilenler
  cizimSunucuda = !window.kediYayin;
  cizimler = [...(v[kod] || []).filter(cizimGecerli), ...yerel];
  cizimleriGuncelle(yerel.length > 0);
}).catch(() => {});                                           // eski sunucu ya da eski telefon kopyası: tarayıcıdakilerle sürer
