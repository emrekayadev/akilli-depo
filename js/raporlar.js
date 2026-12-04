// raporlar.js — Raporlar sayfası (SCRUM-49, SCRUM-52). Bütün veri Ege'nin rapor View'larından gelir:
//   v_depo_raporu              (Sorgu 5, GROUP BY)         depo_id, depo_adi, sehir, urun_cesidi, toplam_adet, toplam_deger
//   v_cok_cikan_urunler        (Sorgu 6, CTE)              urun_id, urun_adi, urun_marka, toplam_cikis, cikis_sayisi
//   v_hareketsiz_urunler       (Sorgu 7, alt sorgu)        urun_id, urun_adi, urun_marka, kategori, toplam_stok, son_cikis
//   v_cok_urunlu_tedarikciler  (Sorgu 8, GROUP BY+HAVING)  tedarikci_id, firma_adi, sehir, urun_sayisi
// View'lar security_invoker: yönetici iki depoyu, görevli kendi deposunu görür.
// v_depo_raporu giriş yapmayan ziyaretçiye boş döner (rolum() ile süzülüyor).

iskeletiKur();

let hareketsizSatirlar = [], tedarikciSatirlar = [];

document.getElementById('indir-hareketsiz').innerHTML = ikon('indir') + '<span>Excel\'e indir</span>';
document.getElementById('indir-tedarikci').innerHTML = ikon('indir') + '<span>Excel\'e indir</span>';
document.getElementById('indir-hareketsiz').addEventListener('click', function () {
  csvIndir('hareketsiz-urunler.csv', ['Ürün', 'Marka', 'Kategori', 'Toplam stok', 'Stoktaki değer (TL)', 'Son çıkış'], hareketsizSatirlar);
});
document.getElementById('indir-tedarikci').addEventListener('click', function () {
  csvIndir('cok-urunlu-tedarikciler.csv', ['Firma', 'Şehir', 'Ürün sayısı'], tedarikciSatirlar);
});

// Yazdır: tarayıcının yazdırma penceresi açılır, oradan PDF olarak da kaydedilebilir (css: @media print)
document.getElementById('yazdir').innerHTML = ikon('yazdir') + '<span>Yazdır / PDF</span>';
document.getElementById('yazdir').addEventListener('click', function () { window.print(); });

yenileDugmesi(yukle);
yukle();
document.addEventListener('veri-degisti', yukle);

async function yukle() {
  ['depo-degeri', 'cok-cikan', 'hareketsiz', 'cok-urunlu'].forEach(id => { document.getElementById(id).innerHTML = yukleniyorHtml(4); });
  katalogSozu = null;
  tedarikciSozu = null;

  const s = await Promise.allSettled([
    getirVarsa(db.from('v_depo_raporu').select('*')),
    getirVarsa(db.from('v_cok_cikan_urunler').select('*')),
    getirVarsa(db.from('v_hareketsiz_urunler').select('*')),
    getirVarsa(db.from('v_cok_urunlu_tedarikciler').select('*')),
    katalogGetir(),
    tedarikcileriGetir(),
    oturumuGetir(),
  ]);

  bolum('depo-degeri', s[0], 'v_depo_raporu', depoDegeriniCiz);
  bolum('cok-cikan', s[1], 'v_cok_cikan_urunler', cokCikanlariCiz);
  bolum('hareketsiz', s[2], 'v_hareketsiz_urunler', hareketsizleriCiz);
  bolum('cok-urunlu', s[3], 'v_cok_urunlu_tedarikciler', tedarikcileriCiz);
  guncellemeYaz();
}

// Her bölüm kendi başına: biri okunamazsa diğerleri yine görünür
function bolum(id, sonuc, view, ciz) {
  const yer = document.getElementById(id);
  if (sonuc.status === 'rejected') { hataGoster(yer, sonuc.reason, yukle); return; }
  if (sonuc.value === null) { yer.innerHTML = bosHtml('Rapor hazır değil', view + ' View\'ı veritabanında bulunamadı.'); return; }
  ciz(yer, sonuc.value);
}

// ---------- Depolardaki malın değeri (SCRUM-49) ----------
function depoDegeriniCiz(yer, veri) {
  if (!veri.length) {
    yer.innerHTML = OTURUM.kullanici
      ? bosHtml('Depo bulunamadı', 'Hesabına bağlı bir depo görünmüyor.')
      : bosHtml('Giriş yapınca görünür', 'Bu rapor giriş yapan kişinin yetkisine göre hazırlanır: yönetici iki depoyu, görevli kendi deposunu görür.') +
        '<p class="ortala"><button class="dugme birincil kucuk" type="button" id="rapor-giris">Giriş yap</button></p>';
    const b = document.getElementById('rapor-giris');
    if (b) b.addEventListener('click', function () { girisIste('Depo değeri raporu için giriş yap.'); });
    return;
  }
  const depolar = veri.slice().sort((a, b) => Number(b.toplam_deger) - Number(a.toplam_deger));
  const toplam = depolar.reduce((t, d) => t + Number(d.toplam_deger), 0);
  const adet = depolar.reduce((t, d) => t + Number(d.toplam_adet), 0);
  const enBuyuk = Math.max(...depolar.map(d => Number(d.toplam_deger)), 1);

  yer.innerHTML =
    '<div class="rapor-toplam"><span class="deger">' + kacir(fiyatYaz(toplam)) + '</span>' +
      '<span class="alt">' + depolar.length + ' depoda ' + sayi(adet) + ' adet ürün</span></div>' +
    '<ul class="cubuk-liste">' + depolar.map(d =>
      '<li>' +
        '<span class="ad"><b>' + kacir(d.depo_adi) + '</b>' + (d.sehir ? '<small>' + kacir(d.sehir) + '</small>' : '') + '</span>' +
        '<span class="deger">' + kacir(fiyatYaz(Number(d.toplam_deger))) + '<small>' + (toplam ? '%' + Math.round(Number(d.toplam_deger) / toplam * 100) : '') + '</small></span>' +
        '<span class="cubuk" role="img" aria-label="' + kacir(d.depo_adi + ': ' + fiyatYaz(Number(d.toplam_deger))) + '"><b style="width:' + (Number(d.toplam_deger) / enBuyuk * 100) + '%"></b></span>' +
        '<span class="alt">' + sayi(d.urun_cesidi) + ' çeşit, ' + sayi(d.toplam_adet) + ' adet</span>' +
      '</li>'
    ).join('') + '</ul>';
}

// ---------- En çok çıkan 5 ürün (SCRUM-49) ----------
function cokCikanlariCiz(yer, veri) {
  if (!veri.length) { yer.innerHTML = bosHtml('Henüz çıkış yok', 'Depodan çıkış yapıldıkça en çok çıkan ürünler burada görünecek.'); return; }
  const urunler = veri.slice().sort((a, b) => b.toplam_cikis - a.toplam_cikis).slice(0, 5);
  const enBuyuk = Math.max(...urunler.map(u => Number(u.toplam_cikis)), 1);
  yer.innerHTML = '<ol class="cubuk-liste sirali">' + urunler.map((u, i) =>
    '<li>' +
      '<span class="sira">' + (i + 1) + '</span>' +
      '<span class="ad"><button type="button" class="urun-link" data-urun="' + kacir(u.urun_adi) + '">' +
        kacir(u.urun_marka ? u.urun_marka + ' ' + u.urun_adi : u.urun_adi) + '</button></span>' +
      '<span class="deger">' + sayi(u.toplam_cikis) + ' <small>adet</small></span>' +
      '<span class="cubuk cikis" role="img" aria-label="' + kacir(u.urun_adi + ': ' + u.toplam_cikis + ' adet çıkış') + '"><b style="width:' + (Number(u.toplam_cikis) / enBuyuk * 100) + '%"></b></span>' +
      '<span class="alt">' + sayi(u.cikis_sayisi) + ' çıkış hareketi</span>' +
    '</li>'
  ).join('') + '</ol>';
}

// ---------- Son 30 günde çıkışı olmayan ürünler (SCRUM-52, tablo 1) ----------
function hareketsizleriCiz(yer, veri) {
  hareketsizSatirlar = [];
  if (!veri.length) {
    document.getElementById('hareketsiz-alt').textContent = 'Son 30 günde her üründen en az bir çıkış olmuş.';
    yer.innerHTML = bosHtml('Hareketsiz ürün yok', 'Son 30 günde bütün ürünlerden çıkış olmuş.');
    return;
  }
  const satirlar = veri.slice().sort((a, b) => b.toplam_stok - a.toplam_stok || a.urun_adi.localeCompare(b.urun_adi, 'tr'));
  const deger = u => { const k = KATALOG[u.urun_adi]; return k && k.fiyat != null ? Number(u.toplam_stok) * Number(k.fiyat) : null; };
  const toplamDeger = satirlar.reduce((t, u) => t + (deger(u) || 0), 0);
  document.getElementById('hareketsiz-alt').textContent =
    satirlar.length + ' ürün 30 gündür depodan çıkmadı; stokta ' + fiyatYaz(toplamDeger) + ' değerinde mal bekliyor.';

  yer.innerHTML = '<div class="tablo-kutu duz"><table class="yigin sarar">' +
    '<thead><tr><th>Ürün</th><th>Kategori</th><th class="sayi">Toplam stok</th><th class="sayi">Stoktaki değer</th><th>Son çıkış</th></tr></thead><tbody>' +
    satirlar.map(function (u) {
      const dg = deger(u);
      hareketsizSatirlar.push([u.urun_adi, u.urun_marka || '', u.kategori || '', u.toplam_stok, dg == null ? '' : dg, u.son_cikis ? gunYaz(u.son_cikis) : 'Hiç çıkış yok']);
      return '<tr>' +
        '<td data-l="Ürün"><div class="urun-hucre">' + urunGorseli(u.urun_adi) + '<span class="metin">' +
          (u.urun_marka ? '<span class="marka-yazi">' + kacir(u.urun_marka) + '</span>' : '') +
          '<button type="button" class="urun-link" data-urun="' + kacir(u.urun_adi) + '">' + kacir(u.urun_adi) + '</button></span></div></td>' +
        '<td data-l="Kategori">' + kacir(u.kategori || '') + '</td>' +
        '<td class="sayi" data-l="Toplam stok">' + sayi(u.toplam_stok) + ' adet</td>' +
        '<td class="sayi" data-l="Stoktaki değer">' + (dg == null ? '' : kacir(fiyatYaz(dg))) + '</td>' +
        '<td data-l="Son çıkış">' + (u.son_cikis ? kacir(kisaTarih(u.son_cikis)) : '<span class="soluk">Hiç çıkış yok</span>') + '</td>' +
      '</tr>';
    }).join('') + '</tbody></table></div>';
}

// ---------- En az 3 ürün sağlayan tedarikçiler (SCRUM-52, tablo 2) ----------
function tedarikcileriCiz(yer, veri) {
  tedarikciSatirlar = [];
  if (!veri.length) { yer.innerHTML = bosHtml('Firma yok', 'Hiçbir tedarikçi en az 3 ürün sağlamıyor.'); return; }
  const firmalar = veri.slice().sort((a, b) => b.urun_sayisi - a.urun_sayisi || a.firma_adi.localeCompare(b.firma_adi, 'tr'));
  const enBuyuk = Math.max(...firmalar.map(f => Number(f.urun_sayisi)), 1);
  yer.innerHTML = '<div class="tablo-kutu duz"><table class="yigin">' +
    '<thead><tr><th>Firma</th><th>Şehir</th><th>Ürün sayısı</th></tr></thead><tbody>' +
    firmalar.map(function (f) {
      tedarikciSatirlar.push([f.firma_adi, f.sehir || '', f.urun_sayisi]);
      const t = TEDARIKCI[f.firma_adi] || {};
      return '<tr>' +
        '<td data-l="Firma"><div class="firma-hucre">' + firmaLogosu(f.firma_adi, 'kucuk') + '<span><b>' + kacir(f.firma_adi) + '</b>' +
          (t.telefon ? '<small>' + telefonLinki(t.telefon) + '</small>' : '') + '</span></div></td>' +
        '<td data-l="Şehir">' + kacir(f.sehir || '') + '</td>' +
        '<td data-l="Ürün sayısı"><span class="sayili-cubuk"><b>' + sayi(f.urun_sayisi) + '</b>' +
          '<span class="cubuk"><b style="width:' + (Number(f.urun_sayisi) / enBuyuk * 100) + '%"></b></span></span></td>' +
      '</tr>';
    }).join('') + '</tbody></table></div>' +
    '<p class="tablo-not">' + firmalar.length + ' firma en az 3 ürün sağlıyor; toplam ' + sayi(firmalar.reduce((t, f) => t + Number(f.urun_sayisi), 0)) + ' ürün.</p>';
}
