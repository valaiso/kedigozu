// ABD sekmesi (kullanıcının isteği, 16 Aralık 2026): konu etiketli ABD hisseleri ve ABD ETF'leri; üstte ABD endeks kartları
// (20 Aralık 2026). Yalnız izleme; Kedi Gözü ve gölge hesaplar (G1–G4) bunları alamaz. Karta ya da satıra tıklayınca hisse
// sayfası (grafik, ƒx Göstergeler, TradingView derecelendirmesi, destek/direnç).

let hisseler = [];
let konular = [];               // ayarlardaki ilk görünüş sırası: konu düğmelerinin sırası sinyalle değişmesin
let seciliKonu = null;          // konu süzgeci: null → hepsi

// Sıra ve sayfalar (kullanıcının isteği, 25 Aralık 2026): günlük ve 4 saatlik TradingView sinyali birlikte, iyiden kötüye (ikisi de
// GÜÇLÜ AL en üstte, ikisi de GÜÇLÜ SAT en altta); eşitse iki puanın ortalaması (ortak.js → iyidenKotuye).
// Aynı anda en çok 10 satır görünür; arama ve konu süzgecinde de (ortak.js → sayfaliListe).
const tablolar = { hisse: sayfaliListe("hisse", abdSatiri), etf: sayfaliListe("etf", abdSatiri) };

// Konu süzgeci: her konu bir düğme (yanında hisse sayısı); seçili konuya yeniden basınca hepsi görünür.
function suzgecYaz() {
  const kutu = document.getElementById("konu-suzgec");
  const sayilar = new Map(konular.map((k) => [k, 0])), renkNo = new Map();
  for (const h of hisseler) {
    sayilar.set(h.konu, (sayilar.get(h.konu) || 0) + 1);
    renkNo.set(h.konu, h.konu_no);
  }
  kutu.hidden = sayilar.size < 2;
  if (kutu.hidden) return;
  const dugme = (konu, metin, n) => `<button type="button" class="konu-dugme${seciliKonu === konu ? " secili" : ""}"
      data-konu="${konu === null ? "" : kacis(konu)}" aria-pressed="${seciliKonu === konu}"
      ${konu === null ? "" : `style="--konu:${konuRengi(renkNo.get(konu))}"`}>${kacis(metin)} <span class="soluk">${n}</span></button>`;
  kutu.innerHTML = dugme(null, "Hepsi", hisseler.length) + [...sayilar].map(([k, n]) => dugme(k, k, n)).join("");
}

// Arama (kullanıcının isteği, 20 Aralık 2026): hisselerde kod, ad ya da konu; ETF'lerde kod ya da ad. Yazmaya başlayınca
// konu süzgeci "Hepsi"ne döner (aranan hisse başka konudaysa da bulunsun); sonra konu seçilirse ikisi birlikte süzer.
let hisseArama = "", etfArama = "";
let etfler = [];
const hisseEslesenler = () => hisseler.filter((h) => (seciliKonu === null || h.konu === seciliKonu)
  && aramaUyar(hisseArama, h.kod, h.ad, h.konu));
const etfEslesenler = () => etfler.filter((e) => aramaUyar(etfArama, e.kod, e.ad, e.konu, e.aciklama));
const sayfaAc = (e) => { if (e) location.href = `hisse.html?kod=${encodeURIComponent(e.kod)}`; };

function hisseYaz() {
  const liste = hisseEslesenler();
  tablolar.hisse.yaz(liste, `“${kacis(hisseArama.trim())}” ile eşleşen ABD hissesi yok${seciliKonu === null ? "" : " (seçili konuda)"}.`);
  document.getElementById("hisse-ara-sonuc").textContent = aramaOzeti(hisseArama, liste.length);
  suzgecYaz();
}

function etfYaz() {
  const liste = etfEslesenler();
  tablolar.etf.yaz(liste, `“${kacis(etfArama.trim())}” ile eşleşen ETF yok.`);
  document.getElementById("etf-ara-sonuc").textContent = aramaOzeti(etfArama, liste.length, "ETF");
}

document.getElementById("konu-suzgec").addEventListener("click", (e) => {
  const d = e.target.closest(".konu-dugme");
  if (!d) return;
  const konu = d.dataset.konu || null;
  seciliKonu = seciliKonu === konu ? null : konu;
  tablolar.hisse.sayfa = 1;
  hisseYaz();
});

aramaKutusuKur(document.getElementById("hisse-ara"), (metin) => {
  if (!aramaSade(hisseArama) && aramaSade(metin)) seciliKonu = null;
  hisseArama = metin;
  tablolar.hisse.sayfa = 1;
  hisseYaz();
}, () => aramaSade(hisseArama) && sayfaAc(hisseEslesenler()[0]));

aramaKutusuKur(document.getElementById("etf-ara"), (metin) => {
  etfArama = metin;
  tablolar.etf.sayfa = 1;
  etfYaz();
}, () => aramaSade(etfArama) && sayfaAc(etfEslesenler()[0]));

async function yukle() {
  const durum = document.getElementById("durum");
  let r;
  try {
    r = await abdGetir();
  } catch (e) {
    durum.hidden = false;
    durum.textContent = `ABD listesi alınamadı: ${e.message}`;
    return;
  }
  // Endeks kartları (20 Aralık 2026): Panel'deki BIST 100 kartı gibi; eski yanıtta (telefon kopyası) alan yoksa bölüm gizli kalır
  const endeksler = r.endeksler || [];
  document.getElementById("endeks-bolum").hidden = !endeksler.length;
  document.getElementById("endeksler").innerHTML = endeksler.map(endeksKarti).join("");

  konular = [...new Set(r.hisseler.map((h) => h.konu))];
  hisseler = [...r.hisseler].sort(iyidenKotuye);
  // hissede sınır yok (kullanıcının kararı, 25 Aralık 2026): sinir.hisse null gelir, yalnız sayı yazılır
  document.getElementById("hisse-sayi").textContent = r.sinir.hisse ? `${r.hisseler.length} / ${r.sinir.hisse}` : r.hisseler.length;
  document.getElementById("etf-sayi").textContent = `${r.etfler.length} / ${r.sinir.etf}`;
  document.getElementById("hisse-kutu").hidden = !hisseler.length;
  document.getElementById("hisse-arama").hidden = !hisseler.length;
  document.getElementById("hisse-bos").hidden = !!hisseler.length;
  if (seciliKonu !== null && !konular.includes(seciliKonu)) seciliKonu = null;
  hisseYaz();

  etfler = [...r.etfler].sort(iyidenKotuye);
  document.getElementById("etf-kutu").hidden = !etfler.length;
  document.getElementById("etf-arama").hidden = !etfler.length;
  document.getElementById("etf-bos").hidden = !!etfler.length;
  // konusuz ETF'lerde boş sütun gizli
  document.getElementById("etf-liste").closest("table").classList.toggle("konusuz", !etfler.some((e) => e.konu));
  etfYaz();
}

yukle();
