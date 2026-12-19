// Ortak yardımcılar: biçimlendirme, rozetler, veri çekme.

// "sanayi" verideki kaba grup: finans dışı bütün şirketler (THYAO, TCELL, BIMAS da). "Sanayi" yazmak yanıltıyordu
// (10 Aralık 2026 inceleme raporu, site madde 9); grubun kendisi değişmedi.
const GRUP_ADLARI = { sanayi: "Reel sektör", banka: "Banka", sigorta: "Sigorta", holding: "Holding", gyo: "GYO", endeks: "Endeks", emtia: "Emtia", etf: "ABD ETF", abd: "ABD hissesi" };
const ZD_ADLARI = { "4h": "4 saatlik", "1d": "Günlük" };

// ABD sekmesi: hisselerin konu etiketi (ör. "Yarı iletken"). Renk konunun ayarlardaki sırasından (API → konu_no): aynı konu
// her yerde aynı renk, ilk 10 konu birbirinden ayrı.
const KONU_RENKLERI = ["#38bdf8", "#a78bfa", "#f5b83d", "#2dd4bf", "#f472b6", "#fb923c", "#34d399", "#60a5fa", "#e879f9", "#a3e635"];
function konuRengi(no) {
  return KONU_RENKLERI[(Number(no) || 0) % KONU_RENKLERI.length];
}
function konuEtiketi(konu, no) {
  return `<span class="konu-etiket" style="--konu:${konuRengi(no)}">${kacis(konu)}</span>`;
}

function kacis(metin) {
  return String(metin ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function sayi(x, basamak = 2) {
  if (x === null || x === undefined || Number.isNaN(x)) return "–";
  const r = Math.round(x * 10 ** basamak) / 10 ** basamak;     // sıfıra yuvarlanan eksi değer "-0,0" yazılmasın
  // Eksi işareti her yerde "−" (site raporu, düzenleme sonrası, madde 21: "-20", "-0,002" kalmasın)
  return new Intl.NumberFormat("tr-TR", { minimumFractionDigits: basamak, maximumFractionDigits: basamak })
    .format(r === 0 ? 0 : r).replace(/^-/, "−");
}

// Yüzde yazımı her yerde aynı (Türkçe yazım kuralı): işaret önde, yüzde işareti sayının önünde, eksi için "−": +%1,47, −%0,30.
// İşaret yuvarlanmış değere göre: −%0,00 yazılmaz.
function yuzdeYaz(d, basamak = 2, isaret = true) {
  if (d === null || d === undefined || Number.isNaN(d)) return "–";
  const r = Math.round(d * 10 ** basamak) / 10 ** basamak;
  return `${isaret && r > 0 ? "+" : r < 0 ? "−" : ""}%${sayi(Math.abs(r), basamak)}`;
}

// Sunucudan hazır gelen metinlerde (haber gerekçesi, kural gözlemi) eski yazımı düzelt: "+390%" → "+%390", "%-0,1" →
// "−%0,1", "-0,70" → "−0,70", "2026-10-22" → "22.10.2026" (site raporu, düzenleme sonrası, madde 21-22).
function metinBicimi(m) {
  if (!m) return m;
  return String(m)
    .replace(/(?<![\w%.,])([+\-−]?)(\d+(?:[.,]\d+)?)\s*%/g, (_, i, x) => `${i === "-" ? "−" : i}%${x}`)
    .replace(/%\s*[-−](\d)/g, "−%$1")
    .replace(/(?<![\w.,\-−[])-(?=\d)/g, "−")
    .replace(/(?<!\d)(\d{4})-(\d{2})-(\d{2})(?![\dT:])/g, "$3.$2.$1");
}

function yuzde(x, basamak = 2) {
  if (x === null || x === undefined) return "–";
  return yuzdeYaz(x * 100, basamak);
}

function yonSinifi(x) {
  if (!x) return "";
  return x > 0 ? "arti" : "eksi";
}

function etiketSinifi(etiket) {
  return { "GÜÇLÜ AL": "guclu-al", "AL": "al", "TUT": "tut", "SAT": "sat", "GÜÇLÜ SAT": "guclu-sat" }[etiket] || "yok";
}

function rozet(sinyal) {
  if (!sinyal) return '<span class="rozet yok">–</span>';
  return `<span class="rozet ${etiketSinifi(sinyal.etiket)}" title="Puan ${sayi(sinyal.puan, 3)}">${kacis(sinyal.etiket)}</span>`;
}

// Karar puanı = Kedi Gözü puanı: sanal hesabın alım-satım kararını veren puan (−1 … +1, ekranda −100 … +100).
// Hesap, günlük ve 4 saatlik puanın ikisi de AL ve ortalamaları alım eşiğinin (+50, GÜÇLÜ AL sınırı) üstündeyken alır;
// biri SAT olunca satar. Filtreler (piyasa, isabet, oynaklık) Hesap sayfasında.
const KARAR_ESIGI = 0.5;
const KARAR_AGIRLIK = { teknik: 0.4, sira: 0.2, bilanco: 0.2, revizyon: 0.2, haber: 0.15 };   // motorlar/kedi_puani.AGIRLIK
// Tam bilgide yüzde payları (toplam 1,15 olduğundan 100'e oranlanır): teknik %35, üçü %17, haber %13.
const KARAR_PAY = Object.fromEntries(Object.entries(KARAR_AGIRLIK).map(([k, v]) => [k, v / 1.15]));
const KARAR_ACIKLAMA = "Karar puanı (Kedi Gözü puanı): sanal hesabın alım-satım kararını veren puan, −100 … +100. "
  + "Beş bileşen, tam bilgide paylar: en isabetli 5 gösterge %35, XU100 sıralaması %17, bilanço sürprizi %17, "
  + "kurum hedef revizyonu %17, haber puanı %13. O an bilgisi olmayan bileşen dışarıda kalır, kalanlar 100'e tamamlanır. "
  + "+10'un üstü AL, +50'nin üstü GÜÇLÜ AL. Hesap, günlük ve 4 saatlik ikisi de AL ve ortalamaları +50'nin üstündeyken alır "
  + "(piyasa, isabet ve oynaklık filtrelerinden geçerse); biri SAT olunca satar.";

function puan100(p) {
  if (p === null || p === undefined) return "–";
  const r = Math.round(p * 100);
  return `${r > 0 ? "+" : r < 0 ? "−" : ""}${Math.abs(r)}`;
}

// Panel ve hisse başlığı için karar puanı rozetleri (konsey_kisa: {zd: {karar, kedi_puan, …}}).
// altinKolu: ALTIN hesapta karar puanıyla değil altın kolunun aylık kuralıyla alınıp satılır; "alım koşulu" yerine bu yazılır.
function kararPuaniHtml(ko, sade = false, altinKolu = false) {
  if (!ko) return '<span class="soluk">–</span>';
  const parca = (z) => {
    const k = ko[z];
    if (!k || k.kedi_puan === null || k.kedi_puan === undefined) return "";
    return `<span class="karar-parca"><span class="soluk kucuk">${z === "1d" ? '<span class="uzun-ad">Günlük</span><span class="kisa-ad" title="Günlük">G</span>' : "4s"}</span>
      <span class="rozet ${etiketSinifi(k.karar)}" style="min-width:0">${kacis(k.karar)}</span>
      <b class="${yonSinifi(Math.round(k.kedi_puan * 100))}">${puan100(k.kedi_puan)}</b></span>`;
  };
  const g = ko["1d"]?.kedi_puan, d = ko["4h"]?.kedi_puan;
  const alis = g !== null && g !== undefined && d !== null && d !== undefined && g > 0.1 && d > 0.1 && (g + d) / 2 > KARAR_ESIGI;
  const satis = (g !== null && g !== undefined && g < -0.1) || (d !== null && d !== undefined && d < -0.1);
  const durum = altinKolu ? '<span class="karar-durum" title="Hesap ALTIN’ı bu puanla almaz ve satmaz: altın kolu (hesabın altın payı) ayda bir kendi kuralıyla ALTIN ile nakit arasında durur. Ayrıntı Hesap sayfasında, Altın kolu satırında.">hesapta altın kolu kuralı</span>'
    : alis ? '<span class="karar-durum al" title="Günlük ve 4 saatlik ikisi de AL, ortalama +50\'nin üstünde: hesabın puan koşulu sağlanıyor (alım için filtrelerden de geçmeli)">alım koşulu</span>'
    : satis ? '<span class="karar-durum sat" title="Puanlardan biri SAT: hesap bu hisseyi elindeyse satar, yenisini almaz">satış koşulu</span>' : "";
  const icerik = `${parca("1d")}${parca("4h")}`;
  return icerik ? `<span class="karar-puani${sade ? " sade" : ""}">${icerik}${durum}</span>` : '<span class="soluk">–</span>';
}

function oyRozeti(oy) {
  if (oy === null || oy === undefined) return '<span class="rozet yok">–</span>';
  if (oy > 0) return '<span class="rozet al">AL</span>';
  if (oy < 0) return '<span class="rozet sat">SAT</span>';
  return '<span class="rozet tut">TUT</span>';
}

// Tarih yazımı her yerde aynı: yalnız gün "02.12.2026", saatli an "2 Ara 18:34" (Türkiye saati).
const AY_KISA = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
function tarihMetni(iso) {
  if (!iso) return "–";
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : String(iso);
}

function zamanMetni(iso) {
  if (!iso) return "–";
  if (String(iso).length <= 10) return tarihMetni(iso);
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return String(iso);
  const p = Object.fromEntries(new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit",
    hourCycle: "h23", timeZone: "Europe/Istanbul" }).formatToParts(t).map((x) => [x.type, x.value]));
  return `${p.day} ${AY_KISA[Number(p.month) - 1]} ${p.hour}:${p.minute}`;
}

// En yakın direnç (üst satır) ve destek (alt satır), şimdiki fiyata uzaklıklarıyla; tek sütunda (site raporu, düzenleme
// sonrası, madde 15: masaüstünde liste 1440 px'e sığsın). Üstüne gelince 3'er seviye ve güçleri.
function seviyeHucresi(seviyeler, fiyat) {
  const destek = seviyeler?.destek || [], direnc = seviyeler?.direnc || [];
  if ((!destek.length && !direnc.length) || !fiyat) return '<td class="sag soluk">–</td>';
  const uzaklik = (s) => `${s.fiyat > fiyat ? "+" : "−"}%${sayi(Math.abs(s.fiyat / fiyat - 1) * 100, 1)}`;
  const baslik = [...direnc.map((s, i) => `R${i + 1}: ${sayi(s.fiyat, 2)} (${uzaklik(s)}, güç ${sayi(s.guc, 0)})`),
    ...destek.map((s, i) => `D${i + 1}: ${sayi(s.fiyat, 2)} (${uzaklik(s)}, güç ${sayi(s.guc, 0)})`)].join("\n");
  const satir = (s, harf, sinif) => s
    ? `<span class="seviye-satir"><span class="soluk kucuk">${harf}</span> <b class="${sinif}">${sayi(s.fiyat, 2)}</b> <span class="kucuk soluk">${uzaklik(s)}</span></span>`
    : `<span class="seviye-satir soluk">${harf} –</span>`;
  return `<td class="sag seviye-hucre" title="${kacis(baslik)}">${satir(direnc[0], "R", "eksi")}${satir(destek[0], "D", "arti")}</td>`;
}

async function getir(url, secenek) {
  // Telefon kopyasında (yayin.js) veri şifreli paketlerden okunur; değişiklik yapılamaz.
  if (window.kediYayin) {
    if (secenek?.method && secenek.method !== "GET") throw new Error("Telefon kopyasında değişiklik yapılamaz.");
    return window.kediYayin.getir(url);
  }
  const yanit = await fetch(url, secenek);
  if (!yanit.ok) throw new Error(`${url}: ${yanit.status}`);
  return yanit.json();
}

async function guncellemeBaslat(tur, dugme) {
  dugme.disabled = true;
  const eski = dugme.textContent;
  try {
    const s = await getir(`/api/guncelle/${tur}`, { method: "POST" });
    dugme.textContent = "Güncelleme başladı…";
    setTimeout(() => location.reload(), 25000);
    return s;
  } catch (e) {
    dugme.textContent = "Başlatılamadı";
    setTimeout(() => { dugme.textContent = eski; dugme.disabled = false; }, 3000);
  }
}

// Haber puanı rozeti (0-100, 50 nötr). Dil modelsiz geçici puan "*" ile işaretlenir.
// geminiVar === false: Gemini anahtarı yok; olay yoksa "kapalı", yalnızca kural tablosundan gelen puan soluk "kural".
function puanRozeti(p, geminiVar = true) {
  if (geminiVar === false) {
    if (!p || !(p.olay_sayisi > 0)) {
      return '<span class="rozet yok" title="Gemini anahtarı tanımlı değil: haber puanı kapalı. Yalnızca kural tablosundaki olaylar (geri alım, temettü, devre kesici …) puanlanır; şu an öyle bir olay yok.">kapalı</span>';
    }
    const sinifK = p.puan >= 60 ? "al" : p.puan <= 40 ? "sat" : "tut";
    const baslikK = `Haber puanı ${sayi(p.puan, 1)} · ${p.olay_sayisi} olay · ${zamanMetni(p.zaman)} · Gemini anahtarı yok: yalnızca kural tablosu, haberlerin çoğu değerlendirilmedi`;
    return `<span class="rozet puan ${sinifK} guvensiz" title="${kacis(baslikK)}">${sayi(p.puan, 0)} <span class="kucuk">kural</span></span>`;
  }
  if (!p) return '<span class="rozet yok" title="Henüz puanlanmadı">–</span>';
  const sinif = p.puan >= 60 ? "al" : p.puan <= 40 ? "sat" : "tut";
  const not = p.dil_modelsiz ? " · geçici: dil modelsiz puan (Gemini değerlendirmesi bekleniyor)" : "";
  const baslik = `Haber puanı ${sayi(p.puan, 1)} · ${p.olay_sayisi ?? 0} olay · ${zamanMetni(p.zaman)}${not}`;
  return `<span class="rozet puan ${sinif}" title="${kacis(baslik)}">${sayi(p.puan, 0)}${p.dil_modelsiz ? "*" : ""}</span>`;
}

function etkiOku(etki) {
  if (etki === null || etki === undefined) return '<span class="soluk" title="Puanlanmayı bekliyor">…</span>';
  if (etki > 0.005) return `<span class="arti" title="Etki ${sayi(etki, 2)}">▲</span>`;
  if (etki < -0.005) return `<span class="eksi" title="Etki ${sayi(etki, 2)}">▼</span>`;
  return `<span class="soluk" title="Etki ${sayi(etki, 2)}">■</span>`;
}

// Fiyat skoru rozeti (0 ucuz … 100 aşırı pahalı)
function fiyatSkoruRozeti(d) {
  if (!d || d.fiyat_skoru === null || d.fiyat_skoru === undefined) return '<span class="rozet yok" title="Hesaplanmadı">–</span>';
  const s = d.fiyat_skoru;
  const sinif = s < 40 ? "al" : s >= 60 ? "sat" : "tut";
  return `<span class="rozet puan ${sinif}" title="${kacis(`Fiyat skoru ${sayi(s, 1)}: ${d.bant || ""}`)}">${sayi(s, 0)} <span class="kucuk">${kacis(d.bant || "")}</span></span>`;
}

// Rozetler: bilanço (son 7 gün kırmızı), temettü (durum, brüt, verim), aktif tedbir
function tarihKisa(t) {
  return t ? `${t.slice(8, 10)}.${t.slice(5, 7)}` : "–";
}

// Bilanço rozetinin kimliği: takip listesinde bütün satırlarda aynı olan rozet bir kez yazılır (ana.js).
const bilancoAnahtari = (b) => (b ? `${b.durum}|${b.donem}|${b.kalan_gun ?? ""}|${b.aciklama ?? ""}` : null);

function rozetlerHtml(r, atlananBilanco = null) {
  if (!r) return "";
  const parca = [];
  const b = r.bilanco;
  if (b && bilancoAnahtari(b) !== atlananBilanco) {
    parca.push(b.durum === "açıklandı"
      ? `<span class="minirozet" title="${kacis(b.donem)} finansal rapor ${kacis(b.aciklama)} tarihinde açıklandı">Bilanço ${kacis(b.donem)} açıklandı</span>`
      : `<span class="minirozet ${b.kirmizi ? "kirmizi" : ""}" title="${kacis(b.donem)} finansal raporu için son gün ${kacis(b.son_gun)}">Bilanço ${kacis(b.donem)} · ${b.kalan_gun} gün</span>`);
  }
  const t = r.temettu;
  if (t) {
    parca.push(`<span class="minirozet temettu" title="Brüt ${sayi(t.brut_tl, 4)} TL, net ${sayi(t.net_tl, 4)} TL · hak kullanım ${tarihMetni(t.hak_kullanim)}, ödeme ${tarihMetni(t.odeme)} · kaynak ${kacis(t.kaynak)}">
      Temettü ${sayi(t.brut_tl, 2)} TL${t.verim != null ? ` · %${sayi(t.verim * 100, 1)}` : ""} · ${tarihKisa(t.hak_kullanim)} · ${kacis(t.durum || "")}</span>`);
  }
  if (r.tedbir) parca.push('<span class="minirozet kirmizi" title="SPK / Borsa İstanbul tedbiri aktif">TEDBİR</span>');
  return parca.length ? `<div class="rozetler">${parca.join("")}</div>` : "";
}

// Bar kapanış anı (Türkiye saati). 4 saatlik bar: başlangıç + 4 saat, en geç o günün seans sonu (18:10);
// günlük bar: o günün 18:10'u. Sinyal mantığına dokunmaz; yalnızca ekranda "bar henüz kapanmadı" notu için.
function barKapanisi(zaman, zd) {
  if (!zaman) return null;
  const z = String(zaman);
  const seansSonu = new Date(`${z.slice(0, 10)}T18:10:00+03:00`);
  if (zd === "1d" || z.length <= 10) return seansSonu;
  const bitis = new Date(new Date(z).getTime() + 4 * 3600 * 1000);
  return bitis < seansSonu ? bitis : seansSonu;
}

// Son bar henüz kapanmadıysa kısa not (ör. "bar kapanmadı · kapanış 17:00"), kapandıysa boş metin.
function acikBarNotu(zaman, zd) {
  const k = barKapanisi(zaman, zd);
  if (!k || Date.now() >= k.getTime()) return "";
  const saat = k.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });
  return `bar kapanmadı · kapanış ${saat}`;
}

// Sade görünüm: uzun açıklama notları (p.not) iki satıra katlanır, tıklayınca açılır. Sayfalar içeriği sonradan
// doldurduğu için yeni eklenen notlar da izlenir. Kimliği olan notlar (durum mesajı gibi) katlanmaz.
const NOT_KATLAMA_SINIRI = 200;
function notlariKatla(kok = document) {
  kok.querySelectorAll?.("p.not:not([data-katlama]):not([id])").forEach((p) => {
    p.dataset.katlama = "1";
    if (p.textContent.trim().length > NOT_KATLAMA_SINIRI) p.classList.add("katli");
  });
}
document.addEventListener("click", (e) => {
  const p = e.target.closest("p.not.katli, p.not.acik");
  if (!p || e.target.closest("a, button")) return;
  p.classList.toggle("katli");
  p.classList.toggle("acik");
});
let notZamanlayici = null;
new MutationObserver(() => {
  clearTimeout(notZamanlayici);
  notZamanlayici = setTimeout(() => notlariKatla(), 50);
}).observe(document.documentElement, { childList: true, subtree: true });
document.addEventListener("DOMContentLoaded", () => notlariKatla());

// ===== Genel site raporu uygulaması (3 Aralık 2026) =====

// Madde 7: grafik tekerleği. Sayfa aşağı kaydırılırken fare grafiğin üstüne gelince grafik yakınlaşmasın: tekerlek yalnız
// Ctrl (Mac'te ⌘) basılıyken yakınlaştırır, imlecin altındaki bar yerinde kalır. Sürükleyerek kaydırma ve telefonda iki
// parmakla yakınlaştırma açık kalır. Ctrl'siz tekerlekte grafik üstünde kısa bir ipucu belirir.
const GRAFIK_TEKERLEK = {
  handleScroll: { mouseWheel: false, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
  handleScale: { mouseWheel: false, pinch: true, axisPressedMouseMove: true, axisDoubleClickReset: true },
};
function ctrlTekerlek(grafik, kutu) {
  if (!kutu) return;
  kutu._grafik = grafik;                       // grafik yeniden kurulursa dinleyici yenisini kullanır
  if (kutu.dataset.tekerlek) return;
  kutu.dataset.tekerlek = "1";
  let sonIpucu = 0;
  kutu.addEventListener("wheel", (e) => {
    const g = kutu._grafik;
    if (!g) return;
    if (!(e.ctrlKey || e.metaKey)) {
      if (Date.now() - sonIpucu > 5000) { sonIpucu = Date.now(); tekerlekIpucu(kutu); }
      return;
    }
    e.preventDefault();                        // tarayıcının sayfa yakınlaştırması da çalışmasın
    const ts = g.timeScale();
    const r = ts.getVisibleLogicalRange();
    if (!r) return;
    const m = ts.coordinateToLogical(e.clientX - kutu.getBoundingClientRect().left) ?? (r.from + r.to) / 2;
    const kat = e.deltaY > 0 ? 1.2 : 1 / 1.2;
    const from = m - (m - r.from) * kat, to = m + (r.to - m) * kat;
    if (to - from >= 8) ts.setVisibleLogicalRange({ from, to });
  }, { passive: false });
}
function tekerlekIpucu(kutu) {
  let i = kutu.querySelector(".tekerlek-ipucu");
  if (!i) {
    i = document.createElement("div");
    i.className = "tekerlek-ipucu";
    i.textContent = "Yakınlaştırmak için Ctrl + tekerlek";
    kutu.appendChild(i);
  }
  i.classList.add("gorunur");
  clearTimeout(i._zaman);
  i._zaman = setTimeout(() => i.classList.remove("gorunur"), 1600);
}

// Madde 14: erişilebilirlik. Tablo başlıkları ekran okuyucuya sütun başlığı olarak bildirilir (scope), canlı değişen
// fiyat ve durum yazıları okunur (aria-live). Sayfalar tabloları sonradan doldurduğu için yeni eklenenler de izlenir.
const CANLI_BOLGELER = ["fiyat", "zamanlayici", "ekle-mesaj", "durum", "guncelleme-durumu", "alarm-mesaj"];
function erisilebilirlikKur(kok = document) {
  kok.querySelectorAll?.("thead th:not([scope])").forEach((th) => th.setAttribute("scope", th.colSpan > 1 ? "colgroup" : "col"));
  kok.querySelectorAll?.("tbody th:not([scope])").forEach((th) => th.setAttribute("scope", "row"));
  for (const id of CANLI_BOLGELER) {
    const el = document.getElementById(id);
    if (el && !el.hasAttribute("aria-live")) { el.setAttribute("aria-live", "polite"); el.setAttribute("aria-atomic", "true"); }
  }
}

// Madde 6: telefonda alt sekme çubuğu. Üstteki menü telefonda iki üç satıra kırılıyordu; telefonda en sık açılan üç sayfa
// (Hesap, Panel, Bildirim) başparmak hizasında, geri kalanı "Diğer" altında. Masaüstünde görünmez (stil.css).
const ALT_MENU_ANA = ["hesap.html", "index.html", "bildirim.html"];
const ALT_MENU_IKON = {
  "hesap.html": '<path d="M3 7h18v12H3z"/><path d="M16 12h2"/><path d="M3 7l3-3h12l3 3"/>',
  "index.html": '<path d="M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z"/>',
  "bildirim.html": '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  diger: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
};
function altMenuKur() {
  const ust = document.querySelector("header.ust");
  if (!ust || document.querySelector(".alt-menu")) return;
  const linkler = [...ust.querySelectorAll("a.menu")];
  if (linkler.length < 4) return;
  const ikon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ALT_MENU_IKON[k]}</svg>`;
  const ana = ALT_MENU_ANA.map((h) => linkler.find((a) => a.getAttribute("href") === h)).filter(Boolean);
  const diger = linkler.filter((a) => !ana.includes(a));
  const digerSecili = diger.some((a) => a.classList.contains("secili"));
  const nav = document.createElement("nav");
  nav.className = "alt-menu";
  nav.setAttribute("aria-label", "Sayfalar");
  nav.innerHTML = ana.map((a) => `<a href="${a.getAttribute("href")}"${a.classList.contains("secili") ? ' class="secili" aria-current="page"' : ""}>
      ${ikon(a.getAttribute("href"))}<span>${kacis(a.textContent.trim())}</span></a>`).join("")
    + `<button type="button" class="alt-menu-diger-dugme${digerSecili ? " secili" : ""}" aria-expanded="false" aria-controls="alt-menu-diger">
      ${ikon("diger")}<span>${digerSecili ? kacis(diger.find((a) => a.classList.contains("secili")).textContent.trim()) : "Diğer"}</span></button>
    <div class="alt-menu-diger" id="alt-menu-diger" hidden>${diger.map((a) => `<a href="${a.getAttribute("href")}"${a.classList.contains("secili")
      ? ' class="secili" aria-current="page"' : ""}>${kacis(a.textContent.trim())}</a>`).join("")}</div>`;
  document.body.appendChild(nav);
  document.body.classList.add("alt-menulu");
  const dugme = nav.querySelector(".alt-menu-diger-dugme"), panel = nav.querySelector(".alt-menu-diger");
  const kapat = () => { panel.hidden = true; dugme.setAttribute("aria-expanded", "false"); };
  dugme.addEventListener("click", (e) => {
    e.stopPropagation();
    panel.hidden = !panel.hidden;
    dugme.setAttribute("aria-expanded", String(!panel.hidden));
  });
  document.addEventListener("click", (e) => { if (!e.target.closest(".alt-menu")) kapat(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") kapat(); });
}

// Madde 6: uzun bölümler katlanır (<details class="acilir-bolum">). data-masaustu-acik olanlar geniş ekranda açık başlar,
// telefonda kapalı; kullanıcı açıp kapadıktan sonra dokunulmaz.
function acilirBolumleriKur() {
  const genis = window.matchMedia("(min-width: 761px)").matches;
  document.querySelectorAll("details.acilir-bolum:not([data-kuruldu])").forEach((d) => {
    d.dataset.kuruldu = "1";
    if (genis && d.hasAttribute("data-masaustu-acik")) d.open = true;
  });
}

let erisimZamanlayici = null;
new MutationObserver(() => {
  clearTimeout(erisimZamanlayici);
  erisimZamanlayici = setTimeout(() => erisilebilirlikKur(), 80);
}).observe(document.documentElement, { childList: true, subtree: true });
document.addEventListener("DOMContentLoaded", () => {
  erisilebilirlikKur();
  altMenuKur();
  acilirBolumleriKur();
});
