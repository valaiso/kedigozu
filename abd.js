// ABD sekmesi (kullanıcının isteği, 16 Aralık 2026): konu etiketli ABD hisseleri ve ABD ETF'leri. Yalnız izleme; Kedi Gözü
// ve gölge hesaplar (G1–G3) bunları alamaz. Satıra tıklayınca hisse sayfası (grafik, ƒx Göstergeler, TradingView
// derecelendirmesi, destek/direnç).

let hisseler = [];
let seciliKonu = null;          // konu süzgeci: null → hepsi

function abdSatiri(e, sira = 0) {
  const hazir = e.sinyal["4h"] || e.sinyal["1d"];
  return `
    <tr class="tik${sira % 2 ? " cift" : ""}" data-kod="${kacis(e.kod)}" tabindex="0" title="${kacis(e.ad)}: grafiği ve göstergeleri aç">
      <td><b>${kacis(e.kod)}</b> <span class="soluk kucuk abd-ad">${kacis(e.ad)}</span></td>
      <td>${e.konu ? konuEtiketi(e.konu, e.konu_no) : '<span class="soluk">–</span>'}</td>
      <td class="sag">${sayi(e.fiyat)} <span class="soluk kucuk">${kacis(e.para || "USD")}</span></td>
      <td class="sag ${yonSinifi(e.degisim)}">${yuzde(e.degisim)}</td>
      ${hazir ? `<td>${rozet(e.sinyal["4h"])}</td><td>${rozet(e.sinyal["1d"])}</td>` : '<td colspan="2" class="soluk">Sinyal hesaplanmadı</td>'}
      ${seviyeHucresi(e.seviyeler, e.fiyat)}
      <td class="soluk kucuk">${zamanMetni(e.zaman)}</td>
    </tr>`;
}

function satirlariBagla(govde) {
  govde.querySelectorAll("tr.tik").forEach((tr) => {
    const ac = () => { location.href = `hisse.html?kod=${encodeURIComponent(tr.dataset.kod)}`; };
    tr.addEventListener("click", ac);
    tr.addEventListener("keydown", (e) => { if (e.key === "Enter") ac(); });
  });
}

// Konu süzgeci: her konu bir düğme (yanında hisse sayısı); seçili konuya yeniden basınca hepsi görünür.
function suzgecYaz() {
  const kutu = document.getElementById("konu-suzgec");
  const sayilar = new Map(), renkNo = new Map();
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

function hisseYaz() {
  const liste = seciliKonu === null ? hisseler : hisseler.filter((h) => h.konu === seciliKonu);
  const govde = document.getElementById("hisse-liste");
  govde.innerHTML = liste.map(abdSatiri).join("");
  satirlariBagla(govde);
  suzgecYaz();
}

document.getElementById("konu-suzgec").addEventListener("click", (e) => {
  const d = e.target.closest(".konu-dugme");
  if (!d) return;
  const konu = d.dataset.konu || null;
  seciliKonu = seciliKonu === konu ? null : konu;
  hisseYaz();
});

async function yukle() {
  const durum = document.getElementById("durum");
  let r;
  try {
    r = await getir("/api/abd");
  } catch (e) {
    durum.hidden = false;
    durum.textContent = `ABD listesi alınamadı: ${e.message}`;
    return;
  }
  // Konuya göre gruplu: konular ayarlardaki ilk görünüş sırasıyla, konu içinde ayarlardaki sıra
  const konuSirasi = [...new Set(r.hisseler.map((h) => h.konu))];
  hisseler = [...r.hisseler].sort((a, b) => konuSirasi.indexOf(a.konu) - konuSirasi.indexOf(b.konu));
  document.getElementById("hisse-sayi").textContent = `${r.hisseler.length} / ${r.sinir.hisse}`;
  document.getElementById("etf-sayi").textContent = `${r.etfler.length} / ${r.sinir.etf}`;
  document.getElementById("hisse-kutu").hidden = !hisseler.length;
  document.getElementById("hisse-bos").hidden = !!hisseler.length;
  if (seciliKonu !== null && !konuSirasi.includes(seciliKonu)) seciliKonu = null;
  hisseYaz();

  document.getElementById("etf-kutu").hidden = !r.etfler.length;
  document.getElementById("etf-bos").hidden = !!r.etfler.length;
  const govde = document.getElementById("etf-liste");
  govde.closest("table").classList.toggle("konusuz", !r.etfler.some((e) => e.konu));   // konusuz ETF'lerde boş sütun gizli
  govde.innerHTML = r.etfler.map(abdSatiri).join("");
  satirlariBagla(govde);
}

yukle();
