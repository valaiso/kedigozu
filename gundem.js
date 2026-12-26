// Ana paneldeki Piyasa gündemi: Piyasa Haber Puanı, sektör puanları, önemli ekonomi olayları, kurum faiz tahminleri.

const KATEGORI_ADLARI = {
  para_politikasi: "Para politikası", duzenleyici_kurum: "Düzenleyici kurum", maliye_vergi: "Maliye / vergi",
  siyaset: "Siyaset", jeopolitik: "Jeopolitik", kur: "Kur", kredi_notu: "Kredi notu", hukuk_guven: "Hukuk / güven",
  makro_veri: "Makro veri", kuresel: "Küresel", sirket_sektor: "Şirket / sektör", diger: "Diğer",
};
const SURE_ADLARI = { kisa: "kısa vade", orta: "orta vade", uzun: "uzun vade" };
const HEDEF_ADLARI = { sonraki_ppk: "Sonraki PPK", yil_sonu: "Yıl sonu", diger: "Diğer" };

// Piyasa Haber Puanı kartı: en etkili 7 olay, yanında yayın tarihi (yıl-ay-gün); puanın hesaplandığı andan bu kadar
// günden eski olaylar gösterilmez (kullanıcının isteği, 16 Kasım 2026). Puanın kendisi değişmez.
const PIYASA_HABER_ADET = 7;
const PIYASA_HABER_GUN = 7;

function piyasaPuaniKarti(g) {
  const p = g.puan;
  const sinir = (p?.zaman ? new Date(p.zaman) : new Date()).getTime() - PIYASA_HABER_GUN * 86400000;
  const enEtkili = (p?.en_etkili || [])
    .filter((o) => o.yayin && new Date(o.yayin).getTime() >= sinir)
    .slice(0, PIYASA_HABER_ADET)
    .map((o) => `<li>${etkiOku(o.katki)} ${kacis(o.baslik)} <span class="soluk kucuk">(${tarihMetni(o.yayin)})</span></li>`)
    .join("");
  return `
    <div class="ust-satir"><span class="baslik">Piyasa Haber Puanı</span><span class="soluk kucuk">${zamanMetni(p?.zaman)}</span></div>
    <div class="buyuk-puan">${puanRozeti(p)}<span class="soluk kucuk">50 nötr · 100 çok olumlu · 0 çok olumsuz</span></div>
    ${enEtkili ? `<ul class="kisa-liste">${enEtkili}</ul>` : `<p class="soluk kucuk">Son ${PIYASA_HABER_GUN} günde puanı etkileyen olay yok.</p>`}`;
}

function sektorPuanlari(g) {
  if (!g.sektorler.length) return '<div class="ust-satir"><span class="baslik">Sektörler</span></div><p class="soluk kucuk">Sektör etkisi olan olay yok.</p>';
  return `<div class="ust-satir"><span class="baslik">Sektörler</span><span class="soluk kucuk">olaylardan</span></div>
    <table class="sik"><tbody>${g.sektorler.slice(0, 8).map((s) => `
      <tr><td>${kacis(s.ad)}</td><td class="sag">${puanRozeti({ puan: s.puan, olay_sayisi: s.olay_sayisi })}</td></tr>`).join("")}
    </tbody></table>`;
}

// Sektör anahtarlarının adları sunucudan (haber_rapor.SEKTOR_ADLARI): "araci_kurum" değil "Aracı kurum"
// (10 Aralık 2026 inceleme raporu, site madde 4).
let sektorAdlari = {};
function piyasaOlayi(o) {
  const sektor = Object.entries(o.sektor_etkileri || {}).map(([s, e]) => `${sektorAdlari[s] || s} ${e > 0 ? "+" : ""}${sayi(e, 1)}`).join(", ");
  return `<div class="olay">
    <div class="olay-ust">${etkiOku(o.etki)} <a href="${kacis(o.url)}" target="_blank" rel="noopener">${kacis(o.baslik)}</a></div>
    <div class="soluk kucuk">${kacis(KATEGORI_ADLARI[o.kategori] || o.kategori || "")} · ${kacis(SURE_ADLARI[o.sure] || "")} ·
      ${o.kaynak_sayisi} kaynak · ${zamanMetni(o.yayin)} · piyasa etkisi ${sayi(o.etki, 2)}</div>
    ${o.mekanizma ? `<div class="kucuk">${kacis(o.mekanizma)}</div>` : ""}
    ${o.gerekce ? `<div class="kucuk soluk">${kacis(metinBicimi(o.gerekce))}${sektor ? ` · Sektörler: ${kacis(sektor)}` : ""}</div>` : ""}
  </div>`;
}

// Önemli olaylar: piyasaya en büyük etki beklenen 3 olay. Ağırlık = |etki| × güven × kaynak sayısı katkısı; aynı konudaki
// ikinci haber (başlık kelimelerinin yarıya yakını ortak) atlanır. Az kişiyi ilgilendiren olay etkisi küçük puanlandığı için elenir.
const ONEMLI_OLAY = 3;
function olayAgirligi(o) {
  return Math.abs(o.etki || 0) * (o.guven ?? 1) * (1 + 0.3 * Math.log2(Math.max(1, o.kaynak_sayisi || 1)));
}
function kelimeler(baslik) {
  return new Set((baslik || "").toLocaleLowerCase("tr").split(/[^a-zçğıöşü0-9]+/).filter((k) => k.length > 3));
}
// Aynı haberin başlığı farklı iki yazısı: aynı türde, 3 gün içinde ve başlıkta ya da gerekçede aynı ondalıklı sayı
// ("331,4 milyon dolar") geçiyorsa ikincisi atlanır; etkisi büyük olan kalır (10 Aralık 2026 inceleme raporu, site madde 4).
function ondalikSayilar(o) {
  return new Set(`${o.baslik || ""} ${o.gerekce || ""}`.match(/\d+[.,]\d+/g) || []);
}
function ayniHaber(a, b) {
  if (a.kategori !== b.kategori || Math.abs(new Date(a.yayin) - new Date(b.yayin)) > 3 * 86400000) return false;
  const sa = ondalikSayilar(a);
  return [...ondalikSayilar(b)].some((x) => sa.has(x));
}
function enOnemliOlaylar(olaylar) {
  const secilen = [];
  for (const o of [...olaylar].filter((o) => Math.abs(o.etki || 0) >= 0.1 && o.kategori !== "diger")
    .sort((a, b) => olayAgirligi(b) - olayAgirligi(a))) {
    const k = kelimeler(o.baslik);
    const benzer = secilen.some((s) => {
      const ks = kelimeler(s.baslik);
      const ortak = [...k].filter((x) => ks.has(x)).length;
      return ortak / Math.max(1, Math.min(k.size, ks.size)) >= 0.4 || ayniHaber(o, s);
    });
    if (!benzer) secilen.push(o);
    if (secilen.length === ONEMLI_OLAY) break;
  }
  return secilen;
}

// Kurum faiz tahminleri tek birimde (motorlar/haber_rapor.kurum_tahminleri): beklenen politika faizi ve bugünkü faize göre
// değişim. Aynı kurumun aynı hedef için birden çok haberi varsa en yenisi; "2027 sonu" gibi hedefin yılı açıklamadan.
function kurumTahminleri(liste) {
  if (!liste.length) return "";
  const politika = liste.find((t) => t.politika !== null && t.politika !== undefined)?.politika;
  const bp = (x) => (x === null || x === undefined ? "–" : `${x > 0 ? "+" : x < 0 ? "−" : ""}${sayi(Math.abs(x), 0)} bp`);
  // Telefonda kapalı başlar (site raporu, düzenleme sonrası, madde 14); masaüstünde açık.
  return `<details class="acilir-bolum" data-masaustu-acik><summary><h3>Kurumların faiz tahminleri (son 30 gün, haberlerden)</h3></summary>
    <div class="tablo-kutu"><table class="sik">
      <thead><tr><th>Kurum</th><th>Hedef</th><th class="sag" title="Beklenen politika faizi">Beklenen faiz</th>
        <th class="sag" title="Bugünkü politika faizine göre değişim (baz puan; indirim eksi)">Bugüne göre</th><th>Not</th><th class="soluk">Haber</th></tr></thead>
      <tbody>${liste.map((t) => `<tr>
        <td>${kacis(t.kurum)}${t.tekrar > 1 ? ` <span class="soluk kucuk" title="Aynı tahmin ${t.tekrar} haberde geçti; en yenisi gösteriliyor">×${t.tekrar}</span>` : ""}</td>
        <td>${kacis(t.hedef_adi || HEDEF_ADLARI[t.hedef] || t.hedef)}</td>
        <td class="sag">${t.seviye === null || t.seviye === undefined ? "–" : `%${sayi(t.seviye, 2)}`}</td>
        <td class="sag ${yonSinifi(t.degisim)}">${bp(t.degisim)}</td>
        <td class="kucuk soluk sarmal-not">${kacis(t.aciklama || "")}</td><td class="soluk kucuk">${tarihMetni(t.tarih)}</td></tr>`).join("")}
      </tbody></table></div>
    <p class="not">${politika !== null && politika !== undefined ? `Bugünkü politika faizi %${sayi(politika, 2)}. ` : ""}Her satır tek birimde:
      beklenen faiz ve bugüne göre değişim (indirim eksi). Haberde baz puan yazıyorsa faiz bugünkü orandan hesaplanır.
      Aynı kurumun aynı hedef için birden çok haberi varsa en yenisi gösterilir (×2: iki haberde geçti). Aynı gün yayımlanan
      ya da aynı beklentiyi veren anket haberleri tek satırdır. Kararı açıklanan toplantının tahminleri listeden düşer;
      PPK günü karar saatine (14:00) kadar "Sonraki PPK" o günün toplantısıdır.</p></details>`;
}

async function gundemYukle() {
  try {
    const g = await getir("/api/piyasa_gundemi");
    sektorAdlari = g.sektor_adlari || {};
    document.getElementById("piyasa-puani").innerHTML = piyasaPuaniKarti(g);
    document.getElementById("sektor-puanlari").innerHTML = sektorPuanlari(g);
    const onemli = enOnemliOlaylar(g.olaylar);
    document.getElementById("piyasa-olaylari").innerHTML = `
      <div class="ust-satir"><span class="baslik">En önemli ${ONEMLI_OLAY} ekonomi olayı (son 7 gün)</span>
        <span class="soluk kucuk" title="Piyasaya beklenen etki × güven × kaynak sayısına göre seçildi">${g.olaylar.length} olay puanlandı</span></div>
      ${onemli.length ? onemli.map(piyasaOlayi).join("") : '<p class="soluk kucuk">Henüz puanlanmış önemli olay yok.</p>'}`;
    document.getElementById("kurum-tahminleri").innerHTML = kurumTahminleri(g.kurum_tahminleri);
    acilirBolumleriKur();
  } catch (e) {
    document.getElementById("piyasa-puani").innerHTML = `<p class="eksi">Gündem alınamadı: ${kacis(e.message)}</p>`;
  }
}
