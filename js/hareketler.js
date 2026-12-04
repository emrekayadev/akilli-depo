// hareketler.js — Hareket geçmişi (SCRUM-31)
// Veri: v_hareket_gecmisi (olusturulma_tarihi, urun_adi, depo_adi, hareket_tipi, miktar), v_urun_katalog (marka)
// Yeni giriş / çıkış: 'Giriş / çıkış kaydet' düğmesi (SCRUM-36, form ortak.js'de)
// Ürün seçimi Supabase'e .eq('urun_adi', ...) filtresiyle gider, sıralama .order() ile en yeni en üstte.
// Depo ve hareket türü süzgeçleri gelen veri üzerinde sayfada yapılır.

iskeletiKur();

const ekran = { urun: '', depo: '', tip: 'hepsi', satirlar: [] };

document.getElementById('secim-ok').outerHTML = ikon('asagi');
document.getElementById('indir').innerHTML = ikon('indir') + '<span>Excel\'e indir</span>';
document.getElementById('yeni-hareket').innerHTML = ikon('arti') + '<span>Giriş / çıkış kaydet</span>';
document.getElementById('liste').innerHTML = yukleniyorHtml(10);
document.getElementById('olcumler').innerHTML = [1, 2, 3].map(() => '<div class="olcum">' + yukleniyorHtml(2) + '</div>').join('');

yenileDugmesi(yukle);
secenekleriYukle();
yukle();

// SCRUM-36: seçili ürün ve depo forma hazır gelir
document.getElementById('yeni-hareket').addEventListener('click', function () {
  hareketFormunuAc({ urunAdi: ekran.urun, depoAdi: ekran.depo });
});

// Yeni hareket kaydedilince (ya da giriş yapılınca) liste yenilenir
document.addEventListener('veri-degisti', function () { secenekleriYukle(); yukle(); });

document.getElementById('urun').addEventListener('change', function () {
  ekran.urun = this.value;
  yukle();
});

document.getElementById('indir').addEventListener('click', function () {
  const satirlar = gorunenSatirlar().map(h => [
    new Date(h.olusturulma_tarihi).toLocaleString('tr-TR'), h.urun_adi, h.depo_adi,
    girisMi(h.hareket_tipi) ? 'Giriş' : 'Çıkış', h.miktar,
  ]);
  csvIndir('stok-hareketleri.csv', ['Tarih', 'Ürün', 'Depo', 'Hareket', 'Miktar'], satirlar);
});

// Ürün listesi ve depo düğmeleri (bütün hareketlerden çıkarılır)
async function secenekleriYukle() {
  try {
    const veri = await getir(db.from('v_hareket_gecmisi').select('urun_adi, depo_adi'));
    await katalogGetir();   // ürün adlarının yanına marka
    const urunler = [...new Set(veri.map(h => h.urun_adi))].sort((a, b) => a.localeCompare(b, 'tr'));
    const depolar = [...new Set(veri.map(h => h.depo_adi))].sort((a, b) => a.localeCompare(b, 'tr'));

    document.getElementById('urun').innerHTML = '<option value="">Bütün ürünler</option>' +
      urunler.map(u => '<option value="' + kacir(u) + '"' + (u === ekran.urun ? ' selected' : '') + '>' + kacir(markaliAd(u)) + '</option>').join('');

    const kutu = document.getElementById('depolar');
    kutu.innerHTML = ['', ...depolar].map(d =>
      '<button type="button" data-depo="' + kacir(d) + '" aria-pressed="' + (d === ekran.depo) + '">' +
      (d ? kacir(d) : 'Bütün depolar') + '</button>'
    ).join('');
    kutu.querySelectorAll('button').forEach(b => b.addEventListener('click', function () {
      ekran.depo = this.dataset.depo;
      kutu.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === this)));
      ciz();
    }));
  } catch (hata) { /* seçenekler olmadan da liste çalışır */ }
}

// Supabase'den hareketleri çek
async function yukle() {
  let sorgu = db.from('v_hareket_gecmisi').select('*').order('olusturulma_tarihi', { ascending: false });
  if (ekran.urun) sorgu = sorgu.eq('urun_adi', ekran.urun);   // WHERE urun_adi = '...'

  try {
    const sonuc = await Promise.all([getir(sorgu), katalogGetir()]);   // katalog: ürün adının yanında marka
    ekran.satirlar = sonuc[0];
    ciz();
    guncellemeYaz();
  } catch (hata) {
    document.getElementById('olcumler').innerHTML = '';
    hataGoster(document.getElementById('liste'), hata, yukle);
  }
}

function gorunenSatirlar() {
  return ekran.satirlar
    .filter(h => !ekran.depo || h.depo_adi === ekran.depo)
    .filter(h => ekran.tip === 'hepsi' || (ekran.tip === 'giris') === girisMi(h.hareket_tipi));
}

function ciz() {
  cipleriCiz();
  ozetiCiz();
  listeyiCiz();
}

function cipleriCiz() {
  const depodakiler = ekran.satirlar.filter(h => !ekran.depo || h.depo_adi === ekran.depo);
  const giris = depodakiler.filter(h => girisMi(h.hareket_tipi)).length;
  const cipler = [
    { deger: 'hepsi', ad: 'Hepsi', sayi: depodakiler.length, sinif: '' },
    { deger: 'giris', ad: 'Girişler', sayi: giris, sinif: 'giris' },
    { deger: 'cikis', ad: 'Çıkışlar', sayi: depodakiler.length - giris, sinif: 'cikis' },
  ];
  const kutu = document.getElementById('cipler');
  kutu.innerHTML = cipler.map(c =>
    '<button type="button" class="cip" data-tip="' + c.deger + '" aria-pressed="' + (ekran.tip === c.deger) + '">' +
    (c.sinif ? '<i class="' + c.sinif + '"></i>' : '') + c.ad + ' <span class="say">' + c.sayi + '</span></button>'
  ).join('');
  kutu.querySelectorAll('.cip').forEach(b => b.addEventListener('click', function () {
    ekran.tip = this.dataset.tip;
    ciz();
    document.querySelector('.cip[data-tip="' + ekran.tip + '"]').focus();
  }));
}

// Giriş toplamı, çıkış toplamı ve net değişim (adet)
function ozetiCiz() {
  const liste = gorunenSatirlar();
  const girisler = liste.filter(h => girisMi(h.hareket_tipi));
  const cikislar = liste.filter(h => !girisMi(h.hareket_tipi));
  const girisAdet = girisler.reduce((t, h) => t + h.miktar, 0);
  const cikisAdet = cikislar.reduce((t, h) => t + h.miktar, 0);
  const net = girisAdet - cikisAdet;

  document.getElementById('olcumler').innerHTML =
    '<div class="olcum"><span class="ad">' + ikon('giris', 'giris') + 'Giren ürün</span>' +
      '<span class="deger">+' + sayi(girisAdet) + ' <small>adet</small></span><div class="alt">' + girisler.length + ' giriş hareketi</div></div>' +
    '<div class="olcum"><span class="ad">' + ikon('cikis', 'cikis') + 'Çıkan ürün</span>' +
      '<span class="deger">−' + sayi(cikisAdet) + ' <small>adet</small></span><div class="alt">' + cikislar.length + ' çıkış hareketi</div></div>' +
    '<div class="olcum"><span class="ad">' + ikon('hareket') + 'Net değişim</span>' +
      '<span class="deger">' + (net > 0 ? '+' : net < 0 ? '−' : '') + sayi(Math.abs(net)) + ' <small>adet</small></span>' +
      '<div class="alt">' + (net >= 0 ? 'Stok arttı' : 'Stok azaldı') + '</div></div>';
}

// Hareketleri günlere göre gruplayıp zaman çizelgesi olarak çiz
function listeyiCiz() {
  const yer = document.getElementById('liste');
  const liste = gorunenSatirlar();
  document.getElementById('sonuc').textContent = liste.length + ' hareket gösteriliyor';

  if (liste.length === 0) {
    yer.innerHTML = bosHtml('Hareket bulunamadı', 'Seçtiğiniz ürün, depo ya da hareket türü için kayıt yok. Süzgeçleri değiştirip tekrar deneyin.');
    return;
  }

  const gunler = [];
  liste.forEach(function (h) {
    const gun = gunYaz(h.olusturulma_tarihi);
    let grup = gunler.find(g => g.gun === gun);
    if (!grup) { grup = { gun: gun, hareketler: [] }; gunler.push(grup); }
    grup.hareketler.push(h);
  });

  yer.innerHTML = gunler.map(function (g) {
    const giris = g.hareketler.filter(h => girisMi(h.hareket_tipi)).length;
    return '<div class="gun">' +
      '<div class="gun-bas"><h2>' + kacir(g.gun) + '</h2>' +
      '<span>' + g.hareketler.length + ' hareket: ' + giris + ' giriş, ' + (g.hareketler.length - giris) + ' çıkış</span></div>' +
      '<ul class="hareket-liste">' + g.hareketler.map(h => hareketSatiri(h, { sadeceSaat: true })).join('') + '</ul>' +
    '</div>';
  }).join('');
}
