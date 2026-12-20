"use strict";
const supabaseURL = "https://vambgypcvjvtukzbzxvj.supabase.co";
const supabaseKljuc = "sb_publishable_czXCUzIIXkXKBYD5aB-8tA_PUZIs578";

// Sesiju čuvamo odvojeno od predmeta i ocjena.
function otvoriAuthBazu() {
  return new Promise(function(resolve, reject) {

    const zahtjev = indexedDB.open("GradeFlowAuth", 1);

    zahtjev.onupgradeneeded = function() {
      const baza = zahtjev.result;
      baza.createObjectStore("sesije");
    };

    zahtjev.onsuccess = function() {
      resolve(zahtjev.result);
    };

    zahtjev.onerror = function() {
      reject(zahtjev.error);
    };

  });
}

async function sacuvajSesiju(kljuc, vrijednost) {
  const baza = await otvoriAuthBazu();

  return new Promise(function(resolve, reject) {
    const transakcija = baza.transaction("sesije", "readwrite");
    const pohrana = transakcija.objectStore("sesije");

    pohrana.put(vrijednost, kljuc);

    transakcija.oncomplete = function() {
      baza.close();
      resolve();
    };

    transakcija.onabort = function() {
      baza.close();
      reject(transakcija.error);
    };
  });
}

async function ucitajSesiju(kljuc) {
  const baza = await otvoriAuthBazu();

  return new Promise(function(resolve, reject) {
    const transakcija = baza.transaction("sesije", "readonly");
    const pohrana = transakcija.objectStore("sesije");
    const zahtjev = pohrana.get(kljuc);

    zahtjev.onsuccess = function() {
      resolve(zahtjev.result ?? null);
    };

    zahtjev.onerror = function() {
      reject(zahtjev.error);
    };

    transakcija.oncomplete = function() {
      baza.close();
    };

    transakcija.onabort = function() {
      baza.close();
      reject(transakcija.error);
    };
  });
}

async function obrisiSesiju(kljuc) {
  const baza = await otvoriAuthBazu();

  return new Promise(function(resolve, reject) {
    const transakcija = baza.transaction("sesije", "readwrite");
    const pohrana = transakcija.objectStore("sesije");

    pohrana.delete(kljuc);

    transakcija.oncomplete = function() {
      baza.close();
      resolve();
    };

    transakcija.onabort = function() {
      baza.close();
      reject(transakcija.error);
    };
  });
}

// Supabase skripta učitava se prije ovog fajla na svakoj stranici.
let supabaseKlijent = null;
let prijavljeniId = null;

if (window.supabase) {
  supabaseKlijent = window.supabase.createClient(supabaseURL, supabaseKljuc, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      storage: {
        getItem: ucitajSesiju,
        setItem: sacuvajSesiju,
        removeItem: obrisiSesiju
      }
    }
  });
}

function porukaZaPrijavu(greska) {
  if (greska.code === "invalid_credentials") return "Provjeri e-mail adresu i lozinku.";
  if (greska.code === "email_not_confirmed") return "Prvo potvrdi e-mail adresu putem linka iz poruke.";
  if (greska.code === "weak_password") return "Odaberi dužu i jaču lozinku.";
  if (greska.status === 429) return "Previše pokušaja. Sačekaj malo i pokušaj ponovo.";
  if (!greska.status) return "Provjeri internetsku vezu i pokušaj ponovo.";
  return "Zahtjev nije uspio. Provjeri podatke ili pokušaj kasnije.";
}

async function registrujKorisnika(email, lozinka) {
  const rezultat = await supabaseKlijent.auth.signUp({
    email: email,
    password: lozinka,
    options: {
      emailRedirectTo: new URL("index.html", window.location.href).href
    }
  });
  if (rezultat.error) throw new Error(porukaZaPrijavu(rezultat.error));
  return rezultat.data;
}

async function prijaviKorisnika(email, lozinka) {
  const rezultat = await supabaseKlijent.auth.signInWithPassword({
    email: email,
    password: lozinka
  });
  if (rezultat.error) throw new Error(porukaZaPrijavu(rezultat.error));
  return rezultat.data;
}

async function odjaviKorisnika() {
  const posao = redUpita.then(async function () {
    const rezultat = await supabaseKlijent.auth.signOut({ scope: "local" });
    if (rezultat.error) {
      console.error(rezultat.error.message);
      return false;
    }
    await zatvoriBazu();
    return true;
  });
  redUpita = posao.catch(function () {});
  return await posao;
}
// Kad otvorimo stranicu, Supabase provjerava ko je prijavljen.
async function dohvatiKorisnika() {
  const rezultat = await supabaseKlijent.auth.getUser();
  if (rezultat.error) {
    if (rezultat.error.name === "AuthSessionMissingError" || rezultat.error.status === 401 || rezultat.error.status === 403) {
      return null;
    }
    throw new Error("Ne mogu provjeriti prijavu. Provjeri vezu i pokušaj ponovo.");
  }
  return rezultat.data.user;
}

// Prije upita uporedi sesiju sa korisnikom za kojeg je stranica otvorena.
async function dohvatiKljucBaze() {
  const rezultat = await supabaseKlijent.auth.getSession();
  if (rezultat.error) throw new Error("Provjera sesije nije uspjela. Osvježi stranicu.");
  const sesija = rezultat.data.session;
  if (!sesija || !prijavljeniId) {
    throw new Error("Korisnik nije prijavljen.");
  }
  if (sesija.user.id !== prijavljeniId) {
    throw new Error("Korisnik se promijenio. Osvježi stranicu.");
  }
  return "gradeflow-db-" + prijavljeniId;
}

// Svi podaci aplikacije sada dolaze iz SQLite baze.
function pocetniPodaci() {
  return { predmeti: [], ocjene: [], postavke: { zeljeniProsjek: 4.5, tema: "sistemska" } };
}

async function dohvatiPredmete() {
  return await izvrsiSQL("SELECT * FROM predmeti ORDER BY id");
}

function provjeriNaziv(naziv) {
  if (!naziv.trim() || naziv.trim().length > 60) {
    throw new Error("Unesi naziv predmeta dužine od 1 do 60 znakova.");
  }
}

async function dodajPredmet(naziv) {
  provjeriNaziv(naziv);
  const redovi = await izvrsiSQL("INSERT INTO predmeti (naziv, vrijemeUnosa) VALUES (?, ?) RETURNING *", [naziv.trim(), new Date().toISOString()]);
  return redovi[0];
}

async function izmijeniPredmet(id, naziv) {
  provjeriNaziv(naziv);
  await izvrsiSQL("UPDATE predmeti SET naziv = ? WHERE id = ?", [naziv.trim(), id]);
}

async function obrisiPredmet(id) {
  // ON DELETE CASCADE briše i pripadajuće ocjene.
  await izvrsiSQL("DELETE FROM predmeti WHERE id = ?", [id]);
}

async function dodajOcjenu(oznakaPredmeta, vrijednost) {
  await izvrsiSQL("INSERT INTO ocjene (oznakaPredmeta, vrijednost, vrijemeUnosa) VALUES (?, ?, ?)", [oznakaPredmeta, vrijednost, new Date().toISOString()]);
}

async function izmijeniOcjenu(id, vrijednost) {
  await izvrsiSQL("UPDATE ocjene SET vrijednost = ? WHERE id = ?", [vrijednost, id]);
}

async function obrisiOcjenu(id) {
  await izvrsiSQL("DELETE FROM ocjene WHERE id = ?", [id]);
}

async function izmijeniPostavke(promjene) {
  if ("tema" in promjene) {
    if (!["svijetla", "tamna", "sistemska"].includes(promjene.tema)) throw new Error("Neispravna tema.");
    await izvrsiSQL("UPDATE postavke SET tema = ? WHERE id = 1", [promjene.tema]);
  }
  if ("zeljeniProsjek" in promjene) {
    const cilj = promjene.zeljeniProsjek;
    if (!Number.isFinite(cilj) || cilj < 1 || cilj > 5 || cilj !== Number(cilj.toFixed(2))) throw new Error("Unesi prosjek od 1 do 5, najviše dvije decimale.");
    await izvrsiSQL("UPDATE postavke SET zeljeniProsjek = ? WHERE id = 1", [cilj]);
  }
}

async function ucitajPodatke() {
  const predmeti = await dohvatiPredmete();
  const ocjene = await izvrsiSQL("SELECT * FROM ocjene ORDER BY id");
  const postavke = await izvrsiSQL("SELECT zeljeniProsjek, tema FROM postavke WHERE id = 1");
  return { predmeti: predmeti, ocjene: ocjene, postavke: postavke[0] };
}

async function izveziPodatke() {
  const podaci = await ucitajPodatke();
  // Tekstualne oznake održavaju kompatibilnost sa starim JSON kopijama.
  for (const predmet of podaci.predmeti) predmet.id = "p-" + predmet.id;
  for (const ocjena of podaci.ocjene) {
    ocjena.id = "o-" + ocjena.id;
    ocjena.oznakaPredmeta = "p-" + ocjena.oznakaPredmeta;
  }
  return JSON.stringify(podaci, null, 2);
}

async function uveziPodatke(kopija) {
  provjeriPodatke(kopija);
  await promijeniBazu(function (baza) {
    baza.run("DELETE FROM ocjene");
    baza.run("DELETE FROM predmeti");
    const oznake = new Map();
    for (const predmet of kopija.predmeti) {
      baza.run("INSERT INTO predmeti (naziv, vrijemeUnosa) VALUES (?, ?)", [predmet.naziv, predmet.vrijemeUnosa]);
      const id = baza.exec("SELECT last_insert_rowid()")[0].values[0][0];
      oznake.set(predmet.id, id);
    }
    for (const ocjena of kopija.ocjene) {
      baza.run("INSERT INTO ocjene (oznakaPredmeta, vrijednost, vrijemeUnosa) VALUES (?, ?, ?)", [oznake.get(ocjena.oznakaPredmeta), ocjena.vrijednost, ocjena.vrijemeUnosa]);
    }
    baza.run("UPDATE postavke SET zeljeniProsjek = ?, tema = ? WHERE id = 1", [kopija.postavke.zeljeniProsjek, kopija.postavke.tema]);
  });
}

async function vratiPocetnePodatke() {
  await uveziPodatke(pocetniPodaci());
}

// 3. Izračunaj prosjek jednog predmeta.
// Primjer za dvije ocjene je (4 + 5) / 2 = 4,5.
function izracunajProsjek(ocjene) {
  if (ocjene.length === 0) {
    return null;
  }

  let zbir = 0;
  for (const ocjena of ocjene) {
    zbir = zbir + ocjena.vrijednost;
  }

  return zbir / ocjene.length;
}

// 4. Izdvoji samo ocjene koje pripadaju ovom predmetu.
function ocjenePredmeta(sveOcjene, predmet) {
  const pronadjeneOcjene = [];
  for (const ocjena of sveOcjene) {
    if (ocjena.oznakaPredmeta === predmet.id) {
      ocjena.nazivPredmeta = predmet.naziv;
      pronadjeneOcjene.push(ocjena);
    }
  }
  return pronadjeneOcjene;
}

// 5. Svaki ocijenjeni predmet ulazi u opći prosjek jednom.
function izracunajOpciProsjek(predmeti) {
  let zbir = 0;
  let broj = 0;

  for (const predmet of predmeti) {
    if (predmet.zakljucnaOcjena !== null) {
      zbir = zbir + predmet.zakljucnaOcjena;
      broj = broj + 1;
    }
  }

  if (broj === 0) {
    return null;
  }
  return zbir / broj;
}

// 6. Za grafikon koristi sve ocjene po redoslijedu unosa.
function uporediDatume(prvi, drugi) {
  return Date.parse(prvi.vrijemeUnosa) - Date.parse(drugi.vrijemeUnosa);
}

function izracunajKretanjeProsjeka(ocjene) {
  let zbir = 0;
  let broj = 0;

  for (const ocjena of ocjene) {
    zbir = zbir + ocjena.vrijednost;
    broj = broj + 1;
    ocjena.prosjekDoSada = zbir / broj;
  }
}

// 7. Izvještaj je privremen. Izvorne podatke čuvamo odvojeno.
async function napraviIzvjestaj() {
  const izvjestaj = await ucitajPodatke();
  izvjestaj.ocjene.sort(uporediDatume);
  izracunajKretanjeProsjeka(izvjestaj.ocjene);

  for (const predmet of izvjestaj.predmeti) {
    predmet.ocjene = ocjenePredmeta(izvjestaj.ocjene, predmet);
    predmet.prosjek = izracunajProsjek(predmet.ocjene);
    predmet.zakljucnaOcjena = null;

    if (predmet.prosjek !== null) {
      predmet.zakljucnaOcjena = Math.round(predmet.prosjek);
    }
  }

  izvjestaj.opciProsjek = izracunajOpciProsjek(izvjestaj.predmeti);
  izvjestaj.razlika = null;
  izvjestaj.napredak = 0;

  if (izvjestaj.opciProsjek !== null) {
    const cilj = izvjestaj.postavke.zeljeniProsjek;
    izvjestaj.razlika = cilj - izvjestaj.opciProsjek;
    izvjestaj.napredak = izvjestaj.opciProsjek / cilj * 100;
    if (izvjestaj.napredak > 100) {
      izvjestaj.napredak = 100;
    }
  }

  return izvjestaj;
}

// 8. Pohrana i provjera kopija. Ovaj dio pročitaj na kraju.
// Provjeri i spremljene podatke i uvezene kopije.
function provjeriPodatke(podaci) {
  if (!podaci || !Array.isArray(podaci.predmeti) || !Array.isArray(podaci.ocjene) || !podaci.postavke) {
    throw new Error("Odaberi potpunu rezervnu kopiju aplikacije GradeFlow.");
  }
  const postavke = podaci.postavke;
  if (Object.keys(podaci).length !== 3 || Object.keys(postavke).length !== 2) {
    throw new Error("Kopija sadrži neočekivana polja.");
  }
  if (!Number.isFinite(postavke.zeljeniProsjek) || postavke.zeljeniProsjek < 1 || postavke.zeljeniProsjek > 5) {
    throw new Error("Unesi željeni prosjek od 1,00 do 5,00.");
  }
  if (postavke.zeljeniProsjek !== Number(postavke.zeljeniProsjek.toFixed(2))) {
    throw new Error("Unesi najviše dvije decimale.");
  }
  if (!["svijetla", "tamna", "sistemska"].includes(postavke.tema)) {
    throw new Error("Odaberi svijetlu, tamnu ili sistemsku temu.");
  }

  const oznake = [];
  for (const zapis of podaci.predmeti.concat(podaci.ocjene)) {
    if (!zapis || typeof zapis.id !== "string" || !zapis.id.trim() || oznake.includes(zapis.id)) {
      throw new Error("Svaki zapis mora imati jedinstvenu oznaku.");
    }
    oznake.push(zapis.id);
    if (typeof zapis.vrijemeUnosa !== "string") {
      throw new Error("Nedostaje datum unosa.");
    }
    const datum = new Date(zapis.vrijemeUnosa);
    if (!Number.isFinite(datum.getTime()) || datum.toISOString() !== zapis.vrijemeUnosa) {
      throw new Error("Datum unosa nije ispravan.");
    }
  }
  const oznakePredmeta = [];
  for (const predmet of podaci.predmeti) {
    if (typeof predmet.naziv !== "string" || !predmet.naziv.trim() || predmet.naziv.length > 60) {
      throw new Error("Unesi naziv predmeta dužine od 1 do 60 znakova.");
    }
    if (Object.keys(predmet).length !== 3) {
      throw new Error("Predmet sadrži neočekivana polja.");
    }
    oznakePredmeta.push(predmet.id);
  }
  for (const ocjena of podaci.ocjene) {
    if (Object.keys(ocjena).length !== 4) {
      throw new Error("Ocjena sadrži neočekivana polja.");
    }
    if (!oznakePredmeta.includes(ocjena.oznakaPredmeta)) {
      throw new Error("Ocjena ne pripada nijednom predmetu.");
    }
    if (!Number.isInteger(ocjena.vrijednost) || ocjena.vrijednost < 1 || ocjena.vrijednost > 5) {
      throw new Error("Odaberi cijelu ocjenu od 1 do 5.");
    }
  }
}

function procitajKopiju(tekst) {
  let podaci;
  try {
    podaci = JSON.parse(tekst);
    podaci = prevediStaruKopiju(podaci);
  } catch {
    throw new Error("Fajl ne sadrži ispravan JSON zapis.");
  }
  provjeriPodatke(podaci);
  return podaci;
}

// Starije verzije koristile su engleske nazive u JSON fajlovima.
function prevediStaruKopiju(stari) {
  if (!stari || !stari.subjects || stari.predmeti) {
    return stari;
  }

  if (!Array.isArray(stari.subjects) || !Array.isArray(stari.grades)) {
    throw new Error("Neispravna rezervna kopija.");
  }
  const novi = pocetniPodaci();
  for (const predmet of stari.subjects) {
    novi.predmeti.push({
      id: predmet.id,
      naziv: predmet.name,
      vrijemeUnosa: predmet.createdAt
    });
  }
  for (const ocjena of stari.grades) {
    novi.ocjene.push({
      id: ocjena.id,
      oznakaPredmeta: ocjena.subjectId,
      vrijednost: ocjena.value,
      vrijemeUnosa: ocjena.createdAt
    });
  }
  const teme = { system: "sistemska", light: "svijetla", dark: "tamna" };
  novi.postavke.tema = teme[stari.settings.theme];
  novi.postavke.zeljeniProsjek = stari.settings.targetAverage;
  return novi;
}

const pocetniPredmeti = [
  { naziv: "Matematika", vrijednost: 5 },
  { naziv: "Fizika", vrijednost: 4 },
  { naziv: "Informatika", vrijednost: 5 }
];

function kreirajTabele(baza) {
  // Uključi provjeru veze između predmeta i ocjena.
  baza.run("PRAGMA foreign_keys = ON");
  baza.run("CREATE TABLE IF NOT EXISTS postavke (id INTEGER PRIMARY KEY CHECK(id = 1), zeljeniProsjek REAL NOT NULL, tema TEXT NOT NULL)");
  baza.run("INSERT OR IGNORE INTO postavke VALUES (1, 4.5, 'sistemska')");

  baza.run(`
    CREATE TABLE IF NOT EXISTS predmeti (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      naziv TEXT NOT NULL,
      vrijemeUnosa TEXT NOT NULL
    )
  `);

  baza.run(`
    CREATE TABLE IF NOT EXISTS ocjene (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      oznakaPredmeta INTEGER NOT NULL,
      vrijednost INTEGER NOT NULL CHECK (vrijednost IN (1, 2, 3, 4, 5)),
      vrijemeUnosa TEXT NOT NULL,
      FOREIGN KEY (oznakaPredmeta) REFERENCES predmeti(id) ON DELETE CASCADE
    )
  `);
}

function dodajPocetnePodatke(baza) {
  for (const predmet of pocetniPredmeti) {
    const vrijemeUnosa = new Date().toISOString();

    baza.run(
      "INSERT INTO predmeti (naziv, vrijemeUnosa) VALUES (?, ?)",
      [predmet.naziv, vrijemeUnosa]
    );

    // SQLite sam dodjeljuje id. Dohvati id upravo dodanog predmeta.
    const rezultat = baza.exec("SELECT last_insert_rowid()");
    const oznakaPredmeta = rezultat[0].values[0][0];

    baza.run(
      "INSERT INTO ocjene (oznakaPredmeta, vrijednost, vrijemeUnosa) VALUES (?, ?, ?)",
      [oznakaPredmeta, predmet.vrijednost, vrijemeUnosa]
    );
  }
}


// IndexedDB čuva binarni sadržaj SQLite baze, bez pretvaranja u JSON.
let otvaranjeBaze = null;
let otvaranjePohrane = null;
let redUpita = Promise.resolve();
let aktivniKljucBaze = null;

function otvoriPohranu() {
  if (otvaranjePohrane === null) {
    otvaranjePohrane = new Promise(function (resolve, reject) {
      const zahtjev = indexedDB.open("GradeFlow", 1);
      zahtjev.onupgradeneeded = function () {
        zahtjev.result.createObjectStore("baze");
      };
      zahtjev.onsuccess = function () { resolve(zahtjev.result); };
      zahtjev.onerror = function () { reject(zahtjev.error); };
    });
  }
  return otvaranjePohrane;
}

async function ucitajBazu(kljuc) {
  const pohrana = await otvoriPohranu();
  return new Promise(function (resolve, reject) {
    const transakcija = pohrana.transaction("baze", "readonly");
    const zahtjev = transakcija.objectStore("baze").get(kljuc);
    zahtjev.onsuccess = function () { resolve(zahtjev.result); };
    zahtjev.onerror = function () { reject(zahtjev.error); };
    transakcija.onabort = function () { reject(transakcija.error); };
  });
}

async function sacuvajBazu(baza, kljuc) {
  const bajtovi = baza.export();
  baza.run("PRAGMA foreign_keys = ON");
  const pohrana = await otvoriPohranu();
  return new Promise(function (resolve, reject) {
    const transakcija = pohrana.transaction("baze", "readwrite");
    transakcija.objectStore("baze").put(bajtovi, kljuc);
    transakcija.oncomplete = function () { resolve(); };
    transakcija.onabort = function () { reject(transakcija.error); };
    transakcija.onerror = function () { reject(transakcija.error); };
  });
}

async function pripremiBazu(kljuc) {
  const SQL = await initSqlJs({
    locateFile: function (nazivFajla) {
      return "https://cdn.jsdelivr.net/npm/sql.js@1.14.1/dist/" + nazivFajla;
    }
  });
  const bajtovi = await ucitajBazu(kljuc);
  let baza;
  if (bajtovi === undefined) {
    baza = new SQL.Database();
    kreirajTabele(baza);
    await sacuvajBazu(baza, kljuc);
  } else {
    baza = new SQL.Database(bajtovi);
    baza.run("PRAGMA foreign_keys = ON");
  }
  return baza;
}

async function zatvoriBazu() {
  const prethodna = otvaranjeBaze;
  otvaranjeBaze = null;
  aktivniKljucBaze = null;
  if (prethodna !== null) {
    const baza = await prethodna.catch(function () { return null; });
    if (baza !== null) baza.close();
  }
}

async function otvoriBazu(kljuc) {
  if (aktivniKljucBaze !== kljuc) {
    await zatvoriBazu();
    aktivniKljucBaze = kljuc;
  }
  if (otvaranjeBaze === null) {
    otvaranjeBaze = pripremiBazu(kljuc);
  }
  try {
    return await otvaranjeBaze;
  } catch (greska) {
    otvaranjeBaze = null;
    aktivniKljucBaze = null;
    throw greska;
  }
}

// Upiti čekaju prethodni upis. Ako spremanje ne uspije, vrati prethodnu bazu.
function promijeniBazu(radnja, samoCitanje = false) {
  const trazeniKljuc = dohvatiKljucBaze();
  trazeniKljuc.catch(function () {});
  const posao = redUpita.then(async function () {
    const kljuc = await trazeniKljuc;
    if (kljuc !== await dohvatiKljucBaze()) {
      throw new Error("Korisnik se promijenio.");
    }
    const baza = await otvoriBazu(kljuc);
    // Za čitanje ne treba prepisivati sačuvanu bazu.
    if (samoCitanje) return radnja(baza);
    const kopija = baza.export();
    baza.run("PRAGMA foreign_keys = ON");
    try {
      const rezultat = radnja(baza);
      await sacuvajBazu(baza, kljuc);
      return rezultat;
    } catch (greska) {
      const SQL = await initSqlJs({ locateFile: function (naziv) {
        return "https://cdn.jsdelivr.net/npm/sql.js@1.14.1/dist/" + naziv;
      } });
      baza.close();
      const obnovljena = new SQL.Database(kopija);
      obnovljena.run("PRAGMA foreign_keys = ON");
      otvaranjeBaze = Promise.resolve(obnovljena);
      throw greska;
    }
  });
  redUpita = posao.catch(function () {});
  return posao;
}

async function izvrsiSQL(upit, parametri = []) {
  const samoCitanje = upit.trim().toUpperCase().startsWith("SELECT ");
  return await promijeniBazu(function (baza) {
    const naredba = baza.prepare(upit);
    const redovi = [];
    try {
      naredba.bind(parametri);
      while (naredba.step()) redovi.push(naredba.getAsObject());
    } finally {
      naredba.free();
    }
    return redovi;
  }, samoCitanje);
}
