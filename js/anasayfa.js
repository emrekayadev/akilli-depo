// anasayfa.js — Genel bakış (SCRUM-26, SCRUM-33)
// Veriler:
//   v_depo_stok        -> özet şeridi ve raf haritası
//   v_kritik_urunler   -> kritik ürün uyarı kutusu
//   v_hareket_gecmisi  -> son hareketler
//   v_tedarikci_ozet   -> kritik ürünlerin tedarikçi yetkilisi ve telefonu
//   v_urun_katalog     -> marka, fiyat ve fotoğraf

iskeletiKur();
document.getElementById('uyari-isareti').innerHTML = ikon('uyari');
yenileDugmesi(hepsiniYukle);
ilkGorunum();
hepsiniYukle();
document.addEventListener('veri-degisti', hepsiniYukle);

// SCRUM-44: kritik ürün listesinden sipariş formu açılır (tedarikçi, depo, ürün ve önerilen miktar hazır gelir)
let kritikSatirlar = [];
document.getElementById('kritik').addEventListener('click', function (e) {
  const b = e.target.closest('[data-siparis]');
  if (!b) return;
  const k = kritikSatirlar[Number(b.dataset.siparis)];
  siparisFormunuAc({ tedarikciAdi: k.tedarikci, depoAdi: k.depo_adi, kalemler: [{ urunAdi: k.urun_adi, miktar: siparisOnerisi(k.miktar, k.kritik_stok) }] });
});

function ilkGorunum() {
  document.getElementById('olcumler').innerHTML = [1, 2, 3, 4].map(() => '<div class="olcum">' + yukleniyorHtml(2) + '</div>').join('');
  document.getElementById('raf-haritasi').innerHTML = yukleniyorHtml(8);
  document.getElementById('kritik').innerHTML = yukleniyorHtml(5);
  document.getElementById('son-hareketler').innerHTML = yukleniyorHtml(5);
}

async function hepsiniYukle() {
  // Üç View aynı anda çekilir; biri hata verirse diğerleri yine gösterilir.
  const sonuc = await Promise.allSettled([
    getir(db.from('v_depo_stok').select('*').order('depo_adi').order('urun_adi')),
    getir(db.from('v_kritik_urunler').select('*').order('eksik_miktar', { ascending: false })),
    getir(db.from('v_hareket_gecmisi').select('*').order('olusturulma_tarihi', { ascending: false })),
    tedarikcileriGetir(),
    katalogGetir(),
  ]);
  const stok = sonuc[0].status === 'fulfilled' ? sonuc[0].value : null;
  const kritik = sonuc[1].status === 'fulfilled' ? sonuc[1].value : null;
  const hareket = sonuc[2].status === 'fulfilled' ? sonuc[2].value : null;

  ozetiGoster(stok, kritik, hareket);

  if (stok) rafHaritasiniGoster(stok);
  else hataGoster(document.getElementById('raf-haritasi'), sonuc[0].reason, hepsiniYukle);

  if (kritik) kritikUrunleriGoster(kritik);
  else hataGoster(document.getElementById('kritik'), sonuc[1].reason, hepsiniYukle);

  if (hareket) sonHareketleriGoster(hareket);
  else hataGoster(document.getElementById('son-hareketler'), sonuc[2].reason, hepsiniYukle);

  guncellemeYaz();
}

// ---------- Özet şeridi ----------
function ozetiGoster(stok, kritik, hareket) {
  const yok = '<span class="deger">–</span>';

  let urunCesidi = yok, depoAlt = '', toplamStok = yok, stokAlt = '';
  if (stok) {
    const depolar = [...new Set(stok.map(s => s.depo_adi))];
    urunCesidi = '<span class="deger">' + sayi(new Set(stok.map(s => s.urun_adi)).size) + '</span>';
    depoAlt = depolar.length + ' depoda kayıtlı';
    toplamStok = '<span class="deger">' + sayi(stok.reduce((t, s) => t + s.miktar, 0)) + ' <small>adet</small></span>';
    stokAlt = depolar.map(d => d + ': ' + sayi(stok.filter(s => s.depo_adi === d).reduce((t, s) => t + s.miktar, 0))).join(', ');
  }

  let kritikSayi = yok, kritikAlt = '';
  if (kritik) {
    const tukenen = kritik.filter(k => k.miktar === 0).length;
    kritikSayi = '<span class="deger">' + sayi(kritik.length) + ' <small>ürün</small></span>';
    kritikAlt = kritik.length === 0 ? 'Bütün stoklar yeterli' : (tukenen ? tukenen + ' tanesi tükendi' : 'Hiçbiri tükenmedi');
  }

  let hareketSayi = yok, hareketAlt = '';
  if (hareket) {
    const giris = hareket.filter(h => girisMi(h.hareket_tipi)).length;
    hareketSayi = '<span class="deger">' + sayi(hareket.length) + '</span>';
    hareketAlt = giris + ' giriş, ' + (hareket.length - giris) + ' çıkış';
  }

  document.getElementById('olcumler').innerHTML =
    olcumKarti(ikon('stok'), 'Ürün çeşidi', urunCesidi, depoAlt) +
    olcumKarti(ikon('genel'), 'Toplam stok', toplamStok, stokAlt) +
    olcumKarti(ikon('uyari', 'kritik'), 'Kritik seviyede', kritikSayi, kritikAlt) +
    olcumKarti(ikon('hareket'), 'Stok hareketi', hareketSayi, hareketAlt);
}

function olcumKarti(ikonHtml, ad, degerHtml, alt) {
  return '<div class="olcum"><span class="ad">' + ikonHtml + kacir(ad) + '</span>' + degerHtml +
    '<div class="alt">' + kacir(alt) + '</div></div>';
}

// ---------- Raf haritası ----------
function rafHaritasiniGoster(stok) {
  const yer = document.getElementById('raf-haritasi');
  if (stok.length === 0) {
    yer.innerHTML = bosHtml('Stok kaydı yok', 'Depolara ürün eklendiğinde burada görünecek.');
    return;
  }

  // Lejant: her durumdan kaç kutu var
  const say = d => stok.filter(s => s.durum === d).length;
  document.getElementById('lejant').innerHTML =
    '<li class="iyi"><i></i>Yeterli <b>' + say('Yeterli') + '</b></li>' +
    '<li class="az"><i></i>Az kaldı <b>' + say('Az kaldı') + '</b></li>' +
    '<li class="yok"><i></i>Tükendi <b>' + say('Tükendi') + '</b></li>';

  const depolar = [...new Set(stok.map(s => s.depo_adi))];
  let sira = 0;

  yer.innerHTML = depolar.map(function (depo) {
    const raflar = stok.filter(s => s.depo_adi === depo);
    const toplam = raflar.reduce((t, s) => t + s.miktar, 0);
    const sorunlu = raflar.filter(s => s.durum !== 'Yeterli').length;

    const kutular = raflar.map(function (s) {
      const d = durumBilgisi(s.durum);
      const bilgi = KATALOG[s.urun_adi];
      const ipucu =
        '<b>' + kacir(markaliAd(s.urun_adi)) + '</b>' + kacir(s.depo_adi) +
        '<br>Stok ' + sayi(s.miktar) + ' adet, kritik seviye ' + sayi(s.kritik_stok) +
        '<br>Durum: ' + kacir(s.durum) + '<br>Tedarikçi: ' + kacir(s.tedarikci) +
        (bilgi && bilgi.fiyat != null ? '<br>Birim fiyat: ' + kacir(fiyatYaz(bilgi.fiyat)) : '');
      return '<button type="button" class="goz ' + d.sinif + '" style="--i:' + (sira++) + '"' +
        ' data-urun="' + kacir(s.urun_adi) + '" data-ipucu="' + kacir(ipucu) + '"' +
        ' aria-label="' + kacir(markaliAd(s.urun_adi) + ', ' + s.miktar + ' adet, ' + s.durum) + '">' +
        '<span class="ust-blok">' + (bilgi && bilgi.urun_marka ? '<span class="marka-yazi">' + kacir(bilgi.urun_marka) + '</span>' : '') +
        '<span class="ad">' + kacir(s.urun_adi) + '</span></span>' +
        '<span class="adet">' + sayi(s.miktar) + '<small>adet</small></span>' +
      '</button>';
    }).join('');

    return '<div class="raf">' +
      '<div class="raf-bas"><h3>' + kacir(depo) + '</h3>' +
      '<span>' + raflar.length + ' ürün, ' + sayi(toplam) + ' adet, ' +
      (sorunlu ? sorunlu + ' ürünün stoğu azaldı' : 'bütün stoklar yeterli') + '</span></div>' +
      '<div class="goz-izgara">' + kutular + '</div></div>';
  }).join('');
}

// ---------- Kritik ürün uyarı kutusu (SCRUM-33) ----------
function kritikUrunleriGoster(kritik) {
  const yer = document.getElementById('kritik');
  document.getElementById('kritik-baslik').textContent = kritik.length
    ? kritik.length + ' ürün kritik seviyenin altında'
    : 'Kritik seviyede ürün yok';

  if (kritik.length === 0) {
    yer.innerHTML = bosHtml('Her şey yolunda', 'Bütün ürünlerin stoğu kritik seviyenin üstünde.');
    return;
  }

  kritikSatirlar = kritik;
  yer.innerHTML = '<ul class="olcek-liste">' + kritik.map(function (k, i) {
    const oran = k.kritik_stok > 0 ? Math.min(100, (k.miktar / k.kritik_stok) * 100) : 0;
    const tukendi = k.miktar === 0;
    // Sipariş için tedarikçinin yetkilisi ve telefonu (v_tedarikci_ozet)
    const firma = TEDARIKCI[k.tedarikci];
    const kisi = firma
      ? '<span class="siparis-kisi">' + firmaLogosu(k.tedarikci, 'kucuk') +
        '<span class="kisi-metin"><b>' + kacir(k.tedarikci) + '</b>' +
        '<small>' + (firma.yetkili_adi ? kacir(firma.yetkili_adi) + (firma.telefon ? ', ' : '') : '') +
        (firma.telefon ? telefonLinki(firma.telefon) : '') + '</small></span></span>'
      : '<span class="siparis-kisi"></span>';
    const gorselli = !!KATALOG[k.urun_adi];
    return '<li' + (gorselli ? ' class="gorselli"' : '') + '>' +
      (gorselli ? urunGorseli(k.urun_adi) : '') +
      '<button type="button" class="urun-link" data-urun="' + kacir(k.urun_adi) + '">' + kacir(markaliAd(k.urun_adi)) + '</button>' +
      '<span class="yer">' + kacir(k.depo_adi) + (firma ? '' : ', ' + kacir(k.tedarikci)) + '</span>' +
      '<span class="sayi' + (tukendi ? ' yok' : '') + '">' + sayi(k.miktar) + ' / ' + sayi(k.kritik_stok) +
        '<small>' + (tukendi ? 'Tükendi' : sayi(k.eksik_miktar) + ' eksik') + '</small></span>' +
      '<div class="olcek" role="img" aria-label="Kritik seviyenin yüzde ' + Math.round(oran) + ' kadar stok var"><b style="width:' + oran + '%"></b></div>' +
      '<div class="kritik-alt">' + kisi +
        '<button type="button" class="dugme kucuk" data-siparis="' + i + '" aria-label="' + kacir(markaliAd(k.urun_adi) + ' için sipariş ver') + '">' +
          ikon('siparis') + '<span>Sipariş ver</span></button>' +
      '</div>' +
    '</li>';
  }).join('') + '</ul>';
}

// ---------- Son hareketler ----------
function sonHareketleriGoster(hareket) {
  const yer = document.getElementById('son-hareketler');
  if (hareket.length === 0) {
    yer.innerHTML = bosHtml('Henüz hareket yok', 'Depoya giriş ya da çıkış olduğunda burada görünecek.');
    return;
  }
  yer.innerHTML = '<ul class="hareket-liste">' + hareket.slice(0, 6).map(h => hareketSatiri(h)).join('') + '</ul>';
}
