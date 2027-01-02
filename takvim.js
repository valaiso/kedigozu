// Takvim sayfası: takip listesinin yaklaşan bilanço, temettü ve genel kurul tarihleri, PPK toplantıları.

const TUR_SINIFI = { "bilanço": "tut", "temettü": "al", "genel kurul": "tut", PPK: "yok", tatil: "sat" };

function tarihUzun(t) {
  return new Date(`${t}T12:00:00`).toLocaleDateString("tr-TR", { day: "2-digit", month: "long", year: "numeric", weekday: "short" });
}

// Telefonda tarih kısa yazılır ("10 Ara 2026", altında gün adı): olayın kendisi ilk ekrana sığsın (inceleme raporu,
// site madde 6). HTML döner; parçalar kaçışlı.
function tarihIkiSatir(t) {
  const d = new Date(`${t}T12:00:00`);
  const gun = d.toLocaleDateString("tr-TR", { day: "2-digit", month: "short", year: "numeric" });
  return `${kacis(gun)}<br><span class="soluk kucuk">${kacis(d.toLocaleDateString("tr-TR", { weekday: "short" }))}</span>`;
}

function olaySatiri(o) {
  const link = (k) => `<a href="hisse.html?kod=${encodeURIComponent(k)}"><b>${kacis(k)}</b></a>`;
  // Aynı gün son günü olan çok sayıda bilanço tek satır (site raporu, düzenleme sonrası, madde 31); hisseler açılır listede
  const hisse = o.kodlar?.length
    ? `<details class="takvim-kodlar"><summary>${o.kodlar.length} hisse</summary>${o.kodlar.map(link).join(", ")}</details>`
    : o.kod ? link(o.kod) : `<span class="soluk">${o.tur === "tatil" ? "Borsa" : "Piyasa"}</span>`;
  return `<tr class="${o.kirmizi ? "kirmizi" : ""}${o.tur === "tatil" ? " tatil-satiri" : ""}">
    <td><span class="uzun-ad">${kacis(tarihUzun(o.tarih))}</span><span class="kisa-ad">${tarihIkiSatir(o.tarih)}</span></td>
    <td class="sag dar-gizle">${o.kalan_gun === 0 ? "bugün" : `${o.kalan_gun} gün`}</td>
    <td>${hisse}</td>
    <td class="dar-gizle"><span class="rozet ${TUR_SINIFI[o.tur] || "yok"}">${kacis(o.tur)}</span></td>
    <td class="sarmal">${kacis(o.baslik)}</td>
    <td class="kucuk soluk takvim-ayrinti">${kacis(metinBicimi(o.ayrinti || ""))}</td></tr>`;
}

function rozetSatiri([kod, r]) {
  const b = r.bilanco, t = r.temettu;
  return `<tr>
    <td><a href="hisse.html?kod=${encodeURIComponent(kod)}"><b>${kacis(kod)}</b></a></td>
    <td class="sarmal${b?.kirmizi ? " eksi" : ""}">${b ? (b.durum === "açıklandı" ? `${kacis(b.donem)} açıklandı (${tarihMetni(b.aciklama)})` : `${kacis(b.donem)} · son gün ${tarihMetni(b.son_gun)} · ${b.kalan_gun} gün`) : '<span class="soluk">–</span>'}</td>
    <td class="sarmal">${t ? `${sayi(t.brut_tl, 2)} TL brüt${t.verim != null ? ` · verim %${sayi(t.verim * 100, 2)}` : ""} · hak kullanım ${tarihMetni(t.hak_kullanim)} · ${kacis(t.durum_adi || t.durum)}` : '<span class="soluk">yaklaşan yok</span>'}</td>
    <td>${r.tedbir ? '<span class="eksi">aktif</span>' : '<span class="soluk">yok</span>'}</td></tr>`;
}

async function takvimYukle(gun) {
  try {
    const v = await getir(`/api/takvim?gun=${gun}`);
    document.getElementById("olaylar").innerHTML = v.olaylar.map(olaySatiri).join("")
      || '<tr><td colspan="6" class="soluk">Bu aralıkta olay yok.</td></tr>';
    document.getElementById("rozetler").innerHTML = Object.entries(v.rozetler).map(rozetSatiri).join("");
  } catch (e) {
    document.getElementById("olaylar").innerHTML = `<tr><td colspan="6" class="eksi">Takvim alınamadı: ${kacis(e.message)}</td></tr>`;
  }
}

document.querySelectorAll("button[data-gun]").forEach((b) => b.addEventListener("click", () => {
  document.querySelectorAll("button[data-gun]").forEach((x) => x.classList.toggle("secili", x === b));
  takvimYukle(b.dataset.gun);
}));
takvimYukle(120);
