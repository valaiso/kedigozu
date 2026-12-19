// Ana panel: endeksler, takip listesi, zamanlanmış işler.

function endeksKarti(e) {
  return `
    <a class="kart tik" href="hisse.html?kod=${encodeURIComponent(e.kod)}">
      <div class="ust-satir"><span class="baslik">${kacis(e.ad)}</span><span class="soluk kucuk">${kacis(e.kod)}</span></div>
      <div class="fiyat">${sayi(e.fiyat)} <span class="kucuk ${yonSinifi(e.degisim)}">${yuzde(e.degisim)}</span></div>
      <div class="sinyaller">
        <div><span class="soluk kucuk">4 saatlik</span>${rozet(e.sinyal["4h"])}</div>
        <div><span class="soluk kucuk">Günlük</span>${rozet(e.sinyal["1d"])}</div>
      </div>
    </a>`;
}

function genislikKarti(g) {
  if (!g?.son) return "";
  const s = g.son;
  const renk = (x) => (x >= 0.6 ? "arti" : x <= 0.3 ? "eksi" : "");
  return `<div class="kart">
      <div class="ust-satir"><span class="baslik">Piyasa genişliği</span><span class="soluk kucuk">${tarihMetni(s.tarih)}</span></div>
      <div class="fiyat"><span class="${renk(s.sma50_ustu)}">%${sayi(s.sma50_ustu * 100, 0)}</span>
        <span class="kucuk soluk">XU100 hisselerinin 50 günlük ortalama üstündeki oranı</span></div>
      <div class="kucuk">200 günlük üstü <b class="${renk(s.sma200_ustu)}">%${s.sma200_ustu === null ? "–" : sayi(s.sma200_ustu * 100, 0)}</b>
        · USD bazlı XU100 <b>${g.usd_xu100 ? sayi(g.usd_xu100.deger, 1) : "–"}</b>
        ${g.usd_xu100_yillik !== null && g.usd_xu100_yillik !== undefined ? `<span class="${yonSinifi(g.usd_xu100_yillik)}">(1 yıl ${yuzde(g.usd_xu100_yillik)})</span>` : ""}</div>
    </div>`;
}

const TAKIP_SUTUN = 11;
// Satırların çoğunda aynı olan bilanço rozeti ("Bilanço 12A/2026 · 91 gün") satırlarda tekrar etmez; tablonun altında bir
// kez yazılır, farklı olanlar satırda kalır (10 Aralık 2026 inceleme raporu, site madde 11).
let ortakBilanco = null;
function ortakBilancoBul(hisseler) {
  const say = new Map();
  for (const h of hisseler) {
    const k = bilancoAnahtari(h.rozetler?.bilanco);
    if (k) say.set(k, (say.get(k) || 0) + 1);
  }
  const [k, n] = [...say.entries()].sort((a, b) => b[1] - a[1])[0] || [];
  return n >= 5 && n >= 0.6 * hisseler.length ? k : null;
}
function ortakBilancoNotu(hisseler) {
  const not = document.getElementById("takip-not");
  const b = ortakBilanco && hisseler.find((h) => bilancoAnahtari(h.rozetler?.bilanco) === ortakBilanco)?.rozetler.bilanco;
  not.hidden = !b;
  if (!b) return;
  not.innerHTML = b.durum === "açıklandı"
    ? `Bilanço: çoğu hissenin ${kacis(b.donem)} finansal raporu açıklandı. Farklı olanlar satırında yazıyor.`
    : `Bilanço: çoğu hissede ${kacis(b.donem)} finansal raporu için son güne ${b.kalan_gun} gün var (${kacis(metinBicimi(b.son_gun || ""))}).
      Farklı olanlar satırında yazıyor.`;
}
function hisseSatiri(h, sira = 0) {
  const xu = h.xu100 === false && h.grup !== "emtia" ? ' <span class="rozet sat" title="Güncel XU100 listesinde değil">XU100 dışı</span>' : "";
  const hazir = h.sinyal["4h"] || h.sinyal["1d"];
  const sinyalHucreleri = hazir
    ? `<td>${rozet(h.sinyal["4h"])}</td><td>${rozet(h.sinyal["1d"])}</td>`
    : '<td colspan="2" class="yukleniyor">Veri çekiliyor…</td>';
  const uy = h.uyarlanmis || {};
  const uyRozet = (u) => u ? `<span class="rozet ${etiketSinifi(u.etiket)}" style="min-width:0" title="Uyarlanmış puan ${sayi(u.puan, 3)}${u.guven === "zayıf" ? " · güven düşük" : ""}">${kacis(u.etiket)}${u.guven === "zayıf" ? "*" : ""}</span>` : "–";
  // İki satır (4s üstte, günlük altta), Gösterge oyu gibi: masaüstünde liste 1440 px'e sığsın (madde 15)
  const uyarlanmisHucre = hazir
    ? `<td class="kucuk"><span class="soluk">4s</span> ${uyRozet(uy["4h"])}<br><span class="soluk">G</span> ${uyRozet(uy["1d"])}</td>` : "<td></td>";
  const ko = h.konsey || {};
  // Gösterge oyu: 70 göstergeden kaçı AL / SAT diyor (karar vermez; karar puanı ayrı sütunda)
  const oySayisi = (z) => ko[z]
    ? `<span class="oy-sayisi" title="${ZD_ADLARI[z]}: ${ko[z].al + ko[z].sat + ko[z].tut} göstergeden ${ko[z].al} AL, ${ko[z].tut} TUT, ${ko[z].sat} SAT"><span class="soluk">${z === "1d" ? "G" : "4s"}</span> <span class="arti">${ko[z].al}</span>/<span class="eksi">${ko[z].sat}</span></span>`
    : "–";
  const konseyHucre = hazir ? `<td class="kucuk">${oySayisi("4h")}<br>${oySayisi("1d")}</td>` : "<td></td>";
  const kararHucre = hazir ? `<td class="karar-hucre">${kararPuaniHtml(ko, false, h.grup === "emtia")}</td>` : "<td></td>";
  const seviyeler = seviyeHucresi(h.seviyeler, h.fiyat);
  // Şirket adı ve rozetler: masaüstünde kodun yanında; telefonda ilk sütun yalnız kod, bunlar satırın altında
  // (site raporu, düzenleme sonrası, madde 12). Alt satır masaüstünde gizli.
  const ek = `${h.ad && h.ad !== h.kod ? `<span class="soluk">${kacis(h.ad)}</span>` : ""}${xu}${rozetlerHtml(h.rozetler, ortakBilanco)}`;
  const cift = sira % 2 ? " cift" : "";
  return `
    <tr class="tik${cift}${ek ? " alti-var" : ""}" data-kod="${kacis(h.kod)}">
      <td><b>${kacis(h.kod)}</b><span class="hisse-ek"> ${ek}</span></td>
      <td class="grup-sutun">${kacis(GRUP_ADLARI[h.grup] || h.grup || "–")}</td>
      <td class="sag">${sayi(h.fiyat)}</td>
      <td class="sag ${yonSinifi(h.degisim)}">${yuzde(h.degisim)}</td>
      ${kararHucre}
      ${sinyalHucreleri}
      ${uyarlanmisHucre}
      ${konseyHucre}
      ${seviyeler}
      <td><button class="cikar" data-cikar="${kacis(h.kod)}" title="Takipten çıkar">×</button></td>
    </tr>${ek ? `
    <tr class="tik hisse-alt${cift}" data-kod="${kacis(h.kod)}"><td colspan="${TAKIP_SUTUN}"><div class="hisse-alt-ic">${ek}</div></td></tr>` : ""}`;
}

// TradingView sinyal sırası (karar puanı eşitse ya da yoksa): GÜÇLÜ AL en üstte, GÜÇLÜ SAT en altta. Önce 4 saatlik
// sinyal, eşitse günlük sinyal, o da eşitse 4 saatlik puan (yüksek önce); sinyali olmayan en sonda.
const SINYAL_SIRASI = { "GÜÇLÜ AL": 0, "AL": 1, "TUT": 2, "SAT": 3, "GÜÇLÜ SAT": 4 };
const sinyalSirasi = (s) => SINYAL_SIRASI[s?.etiket] ?? 5;
function sinyaleGore(a, b) {
  return sinyalSirasi(a.sinyal["4h"]) - sinyalSirasi(b.sinyal["4h"])
    || sinyalSirasi(a.sinyal["1d"]) - sinyalSirasi(b.sinyal["1d"])
    || (b.sinyal["4h"]?.puan ?? -9) - (a.sinyal["4h"]?.puan ?? -9);
}

// Takip listesi karar puanına göre (kullanıcının isteği, 15 Aralık 2026): en iyi puan, GÜÇLÜ AL en üstte. Ölçü hesabın alım
// koşulundaki gibi günlük ve 4 saatlik karar puanının ortalaması (biri yoksa öbürü); eşitse günlük puan, o da eşitse
// TradingView sinyali. Puanı olmayan en sonda. Eşitlerde takip listesindeki sıra korunur.
function kararOrtalamasi(h) {
  const p = ["1d", "4h"].map((z) => h.konsey?.[z]?.kedi_puan).filter((x) => x !== null && x !== undefined);
  return p.length ? p.reduce((a, b) => a + b, 0) / p.length : null;
}
function kararaGore(a, b) {
  const pa = kararOrtalamasi(a), pb = kararOrtalamasi(b);
  if (pa === null || pb === null) return (pa === null) - (pb === null) || sinyaleGore(a, b);
  return pb - pa || (b.konsey["1d"]?.kedi_puan ?? -9) - (a.konsey["1d"]?.kedi_puan ?? -9) || sinyaleGore(a, b);
}

// Önce en iyi 5 hisse görünür; "Fazlası" 10'a açar, gerisi 10'arlı sayfalarda (kullanıcının isteği, 15 Aralık 2026).
// Seçim sayfa yenilenene kadar korunur (yoklama ve ekle/çıkar sonrası yeniden çizimde).
const ILK_GORUNEN = 5, SAYFA_BOYU = 10;
let takipSirali = [], takipGenis = false, takipSayfa = 1;

function takipYaz() {
  const liste = document.getElementById("liste");
  const n = takipSirali.length, boy = takipGenis ? SAYFA_BOYU : ILK_GORUNEN;
  const sayfaSayisi = Math.max(1, Math.ceil(n / boy));
  takipSayfa = Math.min(Math.max(1, takipSayfa), sayfaSayisi);
  const bas = takipGenis ? (takipSayfa - 1) * SAYFA_BOYU : 0;
  const gorunen = takipSirali.slice(bas, bas + boy);
  liste.innerHTML = gorunen.map((h, i) => hisseSatiri(h, i)).join("")
    || `<tr><td colspan="${TAKIP_SUTUN}" class="soluk">Takip listen boş. Yukarıdan XU100 hissesi ekleyebilirsin.</td></tr>`;
  liste.querySelectorAll("tr.tik").forEach((tr) => tr.addEventListener("click", (e) => {
    if (e.target.closest("button")) return;
    location.href = `hisse.html?kod=${encodeURIComponent(tr.dataset.kod)}`;
  }));
  const kutu = document.getElementById("takip-sayfalama");
  kutu.hidden = n <= ILK_GORUNEN;
  if (kutu.hidden) return;
  const aralik = `<span class="soluk kucuk">${gorunen.length > 1 ? `${bas + 1}–${bas + gorunen.length}` : bas + 1} / ${n}</span>`;
  kutu.innerHTML = !takipGenis
    ? `<button type="button" data-sayfa="fazla" aria-expanded="false">Fazlası</button>${aralik}`
    : `${sayfaSayisi > 1 ? Array.from({ length: sayfaSayisi }, (_, i) => i + 1).map((s) =>
        `<button type="button" data-sayfa="${s}" class="${s === takipSayfa ? "secili" : ""}"${s === takipSayfa ? ' aria-current="page"' : ""}>${s}. sayfa</button>`).join("") : ""}
      ${aralik}<button type="button" data-sayfa="az" class="sayfa-az" aria-expanded="true">İlk ${ILK_GORUNEN}'e dön</button>`;
}

document.getElementById("takip-sayfalama").addEventListener("click", (e) => {
  const d = e.target.closest("button[data-sayfa]");
  if (!d) return;
  const s = d.dataset.sayfa;
  if (s === "fazla") [takipGenis, takipSayfa] = [true, 1];
  else if (s === "az") [takipGenis, takipSayfa] = [false, 1];
  else takipSayfa = Number(s);
  takipYaz();
  const bolum = document.getElementById("liste").closest("section");
  if (bolum.getBoundingClientRect().top < 0) bolum.scrollIntoView({ block: "start" });
});

function sektorSatiri(e) {
  const hazir = e.sinyal["4h"] || e.sinyal["1d"];
  return `
    <tr class="tik" data-kod="${kacis(e.kod)}">
      <td><b>${kacis(e.ad)}</b> <span class="soluk kucuk">${kacis(e.kod)}</span></td>
      <td class="sag">${sayi(e.fiyat)}</td>
      <td class="sag ${yonSinifi(e.degisim)}">${yuzde(e.degisim)}</td>
      ${hazir ? `<td>${rozet(e.sinyal["4h"])}</td><td>${rozet(e.sinyal["1d"])}</td>` : '<td colspan="2" class="yukleniyor">Veri çekiliyor…</td>'}
      <td class="soluk kucuk">${zamanMetni(e.zaman)}</td>
    </tr>`;
}

async function evrenYukle() {
  const evren = await getir("/api/evren");
  document.getElementById("evren-listesi").innerHTML = evren
    .filter((h) => !h.takipte)
    .map((h) => `<option value="${kacis(h.kod)}">${kacis(h.ad)} · ${kacis(GRUP_ADLARI[h.grup] || h.grup)}${h.xu030 ? " · XU030" : ""}</option>`)
    .join("");
  return evren;
}

function mesaj(metin, sinif = "") {
  const p = document.getElementById("ekle-mesaj");
  p.textContent = metin;
  p.className = `not ${sinif}`;
}

let bekleyenler = new Set();
let geminiVar = true;   // /api/ozet'ten; yoksa haber puanı "kapalı" / "kural" gösterilir
let yoklama = null;

function yoklamayiBaslat() {
  if (yoklama) return;
  const baslangic = Date.now();
  yoklama = setInterval(async () => {
    const ozet = await yukle();
    const hazir = new Set(ozet.hisseler.filter((h) => h.sinyal["4h"] || h.sinyal["1d"]).map((h) => h.kod));
    bekleyenler = new Set([...bekleyenler].filter((k) => !hazir.has(k)));
    if (bekleyenler.size === 0 || Date.now() - baslangic > 6 * 60 * 1000) {
      clearInterval(yoklama);
      yoklama = null;
      if (bekleyenler.size === 0) mesaj("Veriler hazır.", "arti");
    }
  }, 10000);
}

document.getElementById("ekle-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const kutu = document.getElementById("ekle-kutu");
  const kod = kutu.value.trim().toUpperCase();
  if (!kod) return;
  const yanit = await fetch(`/api/takip/${encodeURIComponent(kod)}`, { method: "POST" });
  const veri = await yanit.json().catch(() => ({}));
  if (!yanit.ok) {
    mesaj(veri.detail || "Eklenemedi.", "eksi");
    return;
  }
  mesaj(veri.mesaj, veri.eklendi ? "" : "soluk");
  kutu.value = "";
  if (veri.eklendi) {
    bekleyenler.add(kod);
    yoklamayiBaslat();
  }
  await Promise.all([yukle(), evrenYukle()]);
});

document.getElementById("liste").addEventListener("click", async (e) => {
  const dugme = e.target.closest("button[data-cikar]");
  if (!dugme) return;
  e.stopPropagation();
  const kod = dugme.dataset.cikar;
  if (!confirm(`${kod} takip listesinden çıkarılsın mı? Geçmiş verisi saklanır, yeniden eklersen kaldığı yerden devam eder.`)) return;
  const yanit = await fetch(`/api/takip/${encodeURIComponent(kod)}`, { method: "DELETE" });
  const veri = await yanit.json().catch(() => ({}));
  mesaj(yanit.ok ? `${kod} takipten çıkarıldı.` : (veri.detail || "Çıkarılamadı."), yanit.ok ? "" : "eksi");
  await Promise.all([yukle(), evrenYukle()]);
});

async function yukle() {
  const [ozet, isler] = await Promise.all([getir("/api/ozet"), getir("/api/isler")]);
  geminiVar = ozet.gemini_var !== false;
  document.getElementById("endeksler").innerHTML = ozet.endeksler.map(endeksKarti).join("") + genislikKarti(ozet.genislik);
  const sektorler = document.getElementById("sektorler");
  sektorler.innerHTML = ozet.sektorler.map(sektorSatiri).join("")
    || '<tr><td colspan="6" class="soluk">ayarlar.yaml içinde sektör endeksi yok</td></tr>';
  sektorler.querySelectorAll("tr.tik").forEach((tr) => tr.addEventListener("click", () => {
    location.href = `hisse.html?kod=${encodeURIComponent(tr.dataset.kod)}`;
  }));
  const hisseSayisi = ozet.hisseler.filter((h) => h.grup !== "emtia").length;
  const emtiaSayisi = ozet.hisseler.length - hisseSayisi;
  document.getElementById("takip-sayi").textContent = ozet.hisseler.length
    ? `${hisseSayisi} hisse${emtiaSayisi ? ` + ${emtiaSayisi} emtia` : ""} · karar puanına göre sıralı` : "";
  ortakBilanco = ortakBilancoBul(ozet.hisseler);
  ortakBilancoNotu(ozet.hisseler);
  takipSirali = [...ozet.hisseler].sort(kararaGore);
  takipYaz();

  const z = isler.zamanlayici;
  document.getElementById("zamanlayici").textContent = z.calisiyor || window.kediYayin ? "" : "Zamanlayıcı kapalı (önizleme)";
  document.getElementById("yenile").disabled = !z.calisiyor;
  return ozet;
}

document.getElementById("karar-baslik").title = `${KARAR_ACIKLAMA} Liste bu puana göre sıralı: günlük ve 4 saatlik puanın ortalaması en yüksek olan en üstte.`;
document.getElementById("yenile").addEventListener("click", (e) => guncellemeBaslat("mum", e.currentTarget));
gundemYukle();
ruzgarYukle();
Promise.all([yukle(), evrenYukle()]).then(([ozet]) => {
  // Veri çekimi süren (sinyali henüz olmayan) hisse varsa hazır olana kadar yokla.
  ozet.hisseler.filter((h) => !h.sinyal["4h"] && !h.sinyal["1d"]).forEach((h) => bekleyenler.add(h.kod));
  if (bekleyenler.size) yoklamayiBaslat();
}).catch((e) => {
  document.getElementById("liste").innerHTML = `<tr><td colspan="${TAKIP_SUTUN}" class="eksi">Veri alınamadı: ${kacis(e.message)}</td></tr>`;
});
