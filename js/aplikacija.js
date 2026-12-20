"use strict";

const stranica = document.body.dataset.page;
const sistemskaTema = window.matchMedia("(prefers-color-scheme: dark)");

// 1. Počni ovdje. Klik na dugme Dodaj predmet pokreće ovu funkciju.
async function posaljiPredmet(dogadjaj) {
  // Ostani na istoj stranici nakon slanja obrasca.
  dogadjaj.preventDefault();
  const polje = document.querySelector("#naziv-predmeta");

  try {
    await dodajPredmet(polje.value);
    polje.value = "";
    await prikaziStranicu();
    prikaziPoruku("Predmet je dodan.");
  } catch (greska) {
    prikaziPoruku(greska.message, true);
  }
}

// 2. Ove funkcije pripremaju tekst za prikaz.
function napraviElement(oznaka, tekst, nazivKlase = "") {
  const stavka = document.createElement(oznaka);
  stavka.textContent = tekst;
  stavka.className = nazivKlase;
  return stavka;
}

function oblikujBroj(vrijednost) {
  if (vrijednost === null) {
    return "–";
  }
  return vrijednost.toFixed(2).replace(".", ",");
}

function prikaziDatum(ocjena) {
  const datum = new Date(ocjena.vrijemeUnosa);
  return datum.toLocaleString("bs-BA", { dateStyle: "medium", timeStyle: "short" });
}

function prikaziPoruku(poruka, greska = false) {
  const okvir = document.querySelector("#poruka");
  okvir.textContent = poruka;
  okvir.classList.toggle("greska", greska);
}

// 3. Primijeni trenutnu temu i pripremi sljedeći klik.
function prikaziTemu(tema) {
  const dugme = document.querySelector("#promijeni-temu");
  let boja = tema;
  if (tema === "sistemska") {
    boja = "svijetla";
    if (sistemskaTema.matches) {
      boja = "tamna";
    }
  }
  document.documentElement.dataset.tema = boja;
  dugme.textContent = tema;

  let sljedecaTema = "svijetla";
  if (tema === "svijetla") {
    sljedecaTema = "tamna";
  }
  if (tema === "tamna") {
    sljedecaTema = "sistemska";
  }

  dugme.title = "Sljedeća tema: " + sljedecaTema;
  dugme.onclick = async function promijeniTemu() {
    try {
      await izmijeniPostavke({ tema: sljedecaTema });
      await prikaziStranicu();
      prikaziPoruku("");
    } catch (greska) {
      prikaziPoruku(greska.message, true);
    }
  };

  sistemskaTema.onchange = function pratiSistem() {
    prikaziTemu(tema);
  };
}

// 4. Ovi brojevi se prikazuju na stranicama Pregled i Ciljevi.
function prikaziNapredak(izvjestaj) {
  document.querySelector("#opci-prosjek").textContent = oblikujBroj(izvjestaj.opciProsjek);
  document.querySelector("#cilj").textContent = oblikujBroj(izvjestaj.postavke.zeljeniProsjek);
  document.querySelector("progress").value = izvjestaj.napredak;
  document.querySelector("#procenat").textContent = Math.floor(izvjestaj.napredak) + "%";
}

function prikaziCilj(izvjestaj) {
  document.querySelector("#unos-cilja").value = izvjestaj.postavke.zeljeniProsjek;
  if (izvjestaj.razlika === null) {
    return;
  }
  const razlika = Math.abs(izvjestaj.razlika);
  document.querySelector("#razlika").textContent = oblikujBroj(razlika);
  if (razlika > 0 && razlika < 0.005) {
    document.querySelector("#razlika").textContent = "<0,01";
  }

  document.querySelector("#naziv-razlike").textContent = "Razlika";
  if (izvjestaj.razlika < 0) {
    document.querySelector("#naziv-razlike").textContent = "Iznad cilja";
  }

  if (izvjestaj.razlika <= 0) {
    document.querySelector("#stanje-cilja").textContent = "Cilj je ostvaren";
    document.querySelector("#opis-cilja").textContent = "Tvoj prosjek je jednak željenom ili je viši.";
  } else {
    document.querySelector("#stanje-cilja").textContent = "Cilj još nije ostvaren";
    document.querySelector("#opis-cilja").textContent = "Tvoj prosjek je niži od željenog.";
  }
}

// 5. Popuni tabelu i nacrtaj grafikone.
function prikaziPregled(izvjestaj) {
  const ocjene = izvjestaj.ocjene;
  document.querySelector("#broj-predmeta").textContent = izvjestaj.predmeti.length;
  document.querySelector("#broj-ocjena").textContent = ocjene.length;
  if (izvjestaj.predmeti.length === 0) {
    return;
  }

  document.querySelector("#brzo-dodaj span").textContent = "Dodaj ocjenu";
  document.querySelector(".pregled-predmeta .prazno").hidden = true;
  document.querySelector("table").hidden = false;
  const tijeloTabele = document.querySelector("tbody");
  tijeloTabele.replaceChildren();
  if (ocjene.length > 0) {
    document.querySelector("#trake").replaceChildren();
  }

  for (const predmet of izvjestaj.predmeti) {
    const red = tijeloTabele.insertRow();
    red.insertCell().textContent = predmet.naziv;
    const celija = red.insertCell();
    if (predmet.ocjene.length === 0) {
      celija.textContent = "Bez ocjena";
    }
    for (const ocjena of predmet.ocjene) {
      celija.append(napraviElement("span", ocjena.vrijednost, "ocjena"));
    }
    red.insertCell().textContent = oblikujBroj(predmet.prosjek);
    red.insertCell().textContent = prikaziZakljucnu(predmet);
    if (predmet.prosjek === null) {
      continue;
    }

    const traka = napraviElement("div", "", "traka");
    const pokazivac = document.createElement("progress");
    pokazivac.max = 5;
    pokazivac.value = predmet.prosjek;
    pokazivac.setAttribute("aria-label", predmet.naziv);
    traka.append(napraviElement("span", predmet.naziv), pokazivac, napraviElement("strong", oblikujBroj(predmet.prosjek)));
    document.querySelector("#trake").append(traka);
  }

  if (ocjene.length === 0) {
    return;
  }
  nacrtajGrafikon(ocjene);
  window.onresize = function prilagodiGrafikon() {
    nacrtajGrafikon(ocjene);
  };
  document.querySelector("#posljednje").replaceChildren();
  // Počni od posljednje ocjene i kreći se unazad.
  let prikazano = 0;
  for (let i = ocjene.length - 1; i >= 0; i--) {
    if (prikazano === 5) {
      break;
    }
    const ocjena = ocjene[i];
    prikazano = prikazano + 1;
    const red = napraviElement("div", "", "posljednji-unos");
    const naziv = napraviElement("div", ocjena.nazivPredmeta);
    naziv.append(napraviElement("p", prikaziDatum(ocjena)));
    red.append(napraviElement("span", ocjena.vrijednost, "ocjena"), naziv);
    document.querySelector("#posljednje").append(red);
  }
}

function prikaziZakljucnu(predmet) {
  if (predmet.zakljucnaOcjena === null) {
    return "–";
  }
  return predmet.zakljucnaOcjena;
}

// 6. Svaka kartica ima svoja dugmad i zasebno pamti odabranu ocjenu.
function napraviKarticu(predmet) {
  const predlozak = document.querySelector("#kartica-predmeta");
  const izvornaKartica = predlozak.content.firstElementChild;
  const kartica = izvornaKartica.cloneNode(true);
  const naslov = kartica.querySelector(".naslov-predmeta");
  const preimenovanje = kartica.querySelector(".obrazac-naziva");
  const polje = preimenovanje.querySelector("input");
  kartica.querySelector("h2").textContent = predmet.naziv;
  kartica.querySelector(".kolicina").textContent = predmet.ocjene.length;
  kartica.querySelector(".prosjek").textContent = oblikujBroj(predmet.prosjek);
  kartica.querySelector(".zakljucna").textContent = prikaziZakljucnu(predmet);
  const uputa = kartica.querySelector(".uputa");
  if (predmet.ocjene.length === 0) {
    uputa.textContent = "Još nema ocjena.";
  } else {
    uputa.textContent = "Klikni na ocjenu da je izmijeniš ili obrišeš.";
  }

  kartica.querySelector(".preimenuj").onclick = function zapocniPreimenovanje() {
    naslov.hidden = true;
    preimenovanje.hidden = false;
    polje.value = predmet.naziv;
    polje.focus();
    polje.select();
  };
  preimenovanje.querySelector(".odustani").onclick = function odustaniOdPreimenovanja() {
    naslov.hidden = false;
    preimenovanje.hidden = true;
    kartica.querySelector(".preimenuj").focus();
  };
  preimenovanje.onsubmit = async function sacuvajNaziv(dogadjaj) {
    dogadjaj.preventDefault();
    try {
      await izmijeniPredmet(predmet.id, polje.value);
      await prikaziStranicu();
      prikaziPoruku("Naziv predmeta je promijenjen.");
    } catch (greska) {
      prikaziPoruku(greska.message, true);
    }
  };
  kartica.querySelector(".ukloni").onclick = async function potvrdiBrisanjePredmeta() {
    if (confirm("Obriši " + predmet.naziv + " i sve njegove ocjene?")) {
      try {
        await obrisiPredmet(predmet.id);
        await prikaziStranicu();
        prikaziPoruku("Predmet i njegove ocjene su obrisani.");
      } catch (greska) {
        prikaziPoruku(greska.message, true);
      }
    }
  };

  const obrazac = kartica.querySelector(".obrazac-ocjene");
  const izbor = obrazac.querySelector("select");
  const dugmeZaSpremanje = obrazac.querySelector(".glavno");
  const radnje = obrazac.querySelector(".radnje");
  let odabranaOznaka = null;

  function urediOcjenu(ocjena, dugmeOcjene) {
    const prethodno = kartica.querySelector(".odabrano");
    if (prethodno) {
      prethodno.classList.remove("odabrano");
    }
    if (dugmeOcjene) {
      dugmeOcjene.classList.add("odabrano");
    }
    if (ocjena === null) {
      odabranaOznaka = null;
      izbor.value = "";
      dugmeZaSpremanje.textContent = "Dodaj ocjenu";
      radnje.hidden = true;
    } else {
      odabranaOznaka = ocjena.id;
      izbor.value = ocjena.vrijednost;
      dugmeZaSpremanje.textContent = "Sačuvaj ocjenu";
      radnje.hidden = false;
    }
    izbor.focus();
  }

  for (const ocjena of predmet.ocjene) {
    const dugmeOcjene = napraviElement("button", ocjena.vrijednost, "ocjena");
    dugmeOcjene.title = "Uredi ocjenu " + ocjena.vrijednost + " od " + prikaziDatum(ocjena);
    dugmeOcjene.setAttribute("aria-label", dugmeOcjene.title);
    dugmeOcjene.onclick = function odaberiOcjenu() {
      urediOcjenu(ocjena, dugmeOcjene);
    };
    kartica.querySelector(".ocjene").append(dugmeOcjene);
  }
  obrazac.querySelector(".odustani").onclick = function odustaniOdIzmjene() {
    urediOcjenu(null);
  };
  obrazac.querySelector(".obrisi-ocjenu").onclick = async function potvrdiBrisanjeOcjene() {
    if (confirm("Obrisati ovu ocjenu iz predmeta " + predmet.naziv + "?")) {
      try {
        await obrisiOcjenu(odabranaOznaka);
        await prikaziStranicu();
        prikaziPoruku("Ocjena je obrisana.");
      } catch (greska) {
        prikaziPoruku(greska.message, true);
      }
    }
  };
  obrazac.onsubmit = async function posaljiOcjenu(dogadjaj) {
    dogadjaj.preventDefault();
    const vrijednost = Number(izbor.value);
    // Spremljena ocjena već ima oznaku. Nova će je tek dobiti.
    try {
      if (odabranaOznaka === null) {
        await dodajOcjenu(predmet.id, vrijednost);
        prikaziPoruku("Ocjena je dodana.");
      } else {
        await izmijeniOcjenu(odabranaOznaka, vrijednost);
        prikaziPoruku("Ocjena je izmijenjena.");
      }
      await prikaziStranicu();
    } catch (greska) {
      prikaziPoruku(greska.message, true);
    }
  };
  return kartica;
}

// 7. Postavke i rezervne kopije.
function pripremiPostavke() {
  for (const opcija of document.querySelectorAll("[name=tema]")) {
    opcija.onchange = async function odaberiTemu() {
      try {
        await izmijeniPostavke({ tema: opcija.value });
        prikaziPoruku("Tema je sačuvana.");
      } catch (greska) {
        prikaziPoruku(greska.message, true);
      }
      await prikaziStranicu();
    };
  }

  document.querySelector("#izvezi").onclick = async function preuzmiKopiju() {
    try {
      const fajl = new Blob([await izveziPodatke()], { type: "application/json" });
      const veza = document.createElement("a");
      veza.href = URL.createObjectURL(fajl);
      veza.download = "gradeflow-kopija.json";
      veza.click();
      setTimeout(function oslobodiAdresu() {
        URL.revokeObjectURL(veza.href);
      }, 1000);
      prikaziPoruku("Rezervna kopija je napravljena.");
    } catch (greska) {
      prikaziPoruku(greska.message, true);
    }
  };

  const polje = document.querySelector("#fajl");
  document.querySelector("#uvezi").onclick = function odaberiFajl() {
    polje.click();
  };
  polje.onchange = async function ucitajKopiju() {
    const fajl = polje.files[0];
    if (!fajl) {
      return;
    }
    polje.value = "";
    try {
      const tekst = await fajl.text();
      const kopija = procitajKopiju(tekst);
      if (confirm("Zamijeniti sve podatke ovom kopijom?")) {
        await uveziPodatke(kopija);
        await prikaziStranicu();
        prikaziPoruku("Rezervna kopija je učitana.");
      }
    } catch (greska) {
      prikaziPoruku(greska.message, true);
    }
  };
  document.querySelector("#obrisi").onclick = async function obrisiSve() {
    if (confirm("Obrisati sve podatke i vratiti početne postavke?")) {
      try {
        await vratiPocetnePodatke();
        await prikaziStranicu();
        prikaziPoruku("Svi podaci su obrisani.");
      } catch (greska) {
        prikaziPoruku(greska.message, true);
      }
    }
  };
}

// 8. Osvježi samo sadržaj otvorene stranice.
async function prikaziStranicu(izvjestaj = null) {
  try {
    if (!izvjestaj) izvjestaj = await napraviIzvjestaj();
  } catch (greska) {
    prikaziPoruku(greska.message, true);
    prikaziTemu("sistemska");
    return;
  }
  prikaziTemu(izvjestaj.postavke.tema);
  if (stranica === "pregled" || stranica === "ciljevi") {
    prikaziNapredak(izvjestaj);
  }
  if (stranica === "pregled") {
    prikaziPregled(izvjestaj);
  }
  if (stranica === "ciljevi") {
    prikaziCilj(izvjestaj);
  }
  if (stranica === "postavke") {
    document.querySelector("[value=" + izvjestaj.postavke.tema + "]").checked = true;
  }
  if (stranica === "predmeti") {
    const spisak = document.querySelector("#spisak-predmeta");
    spisak.replaceChildren();
    document.querySelector("#nema-predmeta").hidden = izvjestaj.predmeti.length > 0;
    for (const predmet of izvjestaj.predmeti) {
      const kartica = napraviKarticu(predmet);
      spisak.append(kartica);
    }
  }
}

async function posaljiCilj(dogadjaj) {
  dogadjaj.preventDefault();
  const cilj = document.querySelector("#unos-cilja").valueAsNumber;
  try {
    await izmijeniPostavke({ zeljeniProsjek: cilj });
    await prikaziStranicu();
    prikaziPoruku("Cilj je sačuvan.");
  } catch (greska) {
    prikaziPoruku(greska.message, true);
  }
}

// Vodoravna osa prati redoslijed unosa ocjena. U grafikon upisujemo samo brojeve.
function nacrtajGrafikon(ocjene) {
  const grafikon = document.querySelector("#kretanje");
  const sirina = grafikon.clientWidth;
  let linije = "";
  let tacke = "";
  let koordinate = "";
  for (let vrijednost = 1; vrijednost <= 5; vrijednost++) {
    const y = 12 + (5 - vrijednost) * 35;
    linije += `<text x="0" y="${y + 4}">${vrijednost}</text><line x1="20" x2="${sirina}" y1="${y}" y2="${y}"/>`;
  }
  for (let i = 0; i < ocjene.length; i++) {
    // Ako postoji samo jedna tačka, postavi je u sredinu.
    let x = sirina / 2;
    if (ocjene.length > 1) {
      const razmak = (sirina - 31) / (ocjene.length - 1);
      x = 24 + i * razmak;
    }
    const y = 12 + (5 - ocjene[i].prosjekDoSada) * 35;
    koordinate += `${x},${y} `;
    if (ocjene.length <= 24 || i === ocjene.length - 1) {
      tacke += `<circle cx="${x}" cy="${y}" r="4"><title>Ocjena ${i + 1}: ${oblikujBroj(ocjene[i].prosjekDoSada)}</title></circle>`;
    }
  }
  const posljednjiProsjek = oblikujBroj(ocjene[ocjene.length - 1].prosjekDoSada);
  grafikon.innerHTML = `<svg role="img" aria-label="Prosjek svih ocjena, posljednja vrijednost ${posljednjiProsjek}">
    ${linije}<polyline points="${koordinate}"/>${tacke}</svg>`;
  const natpisi = napraviElement("div", "", "red");
  natpisi.append(napraviElement("span", "Prva ocjena"), napraviElement("strong", "Trenutni prosjek: " + posljednjiProsjek));
  grafikon.append(natpisi);
}

// 9. Ista polja koristimo za prijavu i za registraciju.
function pripremiPrijavu() {
  const obrazac = document.querySelector("#obrazac-prijave");
  const email = document.querySelector("#email");
  const lozinka = document.querySelector("#lozinka");
  const poruka = document.querySelector("#poruka-prijave");
  const posalji = document.querySelector("#posalji-prijavu");
  const promijeni = document.querySelector("#promijeni-obrazac");
  let registracija = false;

  function prikaziObrazac() {
    const naslov = registracija ? "Registracija" : "Prijava";
    document.title = naslov + " | GradeFlow";
    document.querySelector("#naslov-prijave").textContent = naslov;
    document.querySelector("#pitanje").textContent = registracija ? "Već imaš račun?" : "Nemaš račun?";
    document.querySelector("#uputa-lozinke").hidden = !registracija;
    posalji.textContent = registracija ? "Registruj se" : "Prijavi se";
    promijeni.textContent = registracija ? "Prijavi se" : "Registruj se";
    lozinka.autocomplete = registracija ? "new-password" : "current-password";
    lozinka.value = "";
    poruka.textContent = "";
    poruka.className = "";
    obrazac.hidden = false;
  }

  promijeni.onclick = function () {
    registracija = !registracija;
    prikaziObrazac();
    email.focus();
  };

  obrazac.onsubmit = async function (dogadjaj) {
    dogadjaj.preventDefault();
    if (posalji.disabled) return;
    posalji.disabled = true;
    promijeni.disabled = true;
    poruka.className = "";
    poruka.textContent = "Sačekaj trenutak…";

    try {
      if (registracija) {
        if (lozinka.value.length < 6) throw new Error("Lozinka mora imati najmanje 6 znakova.");
        const podaci = await registrujKorisnika(email.value.trim(), lozinka.value);
        if (!podaci.session) {
          registracija = false;
          prikaziObrazac();
          poruka.textContent = "Provjeri e-mail i klikni na link za potvrdu računa. Zatim se prijavi.";
          return;
        }
      } else {
        await prijaviKorisnika(email.value.trim(), lozinka.value);
      }
      // Nova sesija je sačuvana. Pri ponovnom otvaranju prikazat će se Pregled.
      window.location.replace("index.html");
    } catch (greska) {
      poruka.textContent = greska.message;
      poruka.className = "greska";
    } finally {
      posalji.disabled = false;
      promijeni.disabled = false;
    }
  };

  // Link iz e-maila može prijaviti korisnika u drugoj kartici.
  supabaseKlijent.auth.onAuthStateChange(function (dogadjaj, sesija) {
    if (dogadjaj === "SIGNED_IN" && sesija && !posalji.disabled) {
      window.location.replace("index.html");
    }
  });

  document.querySelector("#provjera").hidden = true;
  prikaziObrazac();
}

// 10. Odjavom zatvaramo bazu. Predmeti i ocjene ostaju sačuvani.
let odjavaUToku = false;

async function odjava() {
  const dugme = document.querySelector("#odjava");
  dugme.disabled = true;
  odjavaUToku = true;
  try {
    const uspjeh = await odjaviKorisnika();
    if (!uspjeh) throw new Error();
    window.location.replace("index.html");
  } catch {
    odjavaUToku = false;
    if (!prijavljeniId) {
      prikaziGreskuPokretanja(new Error("Lokalna sesija je zatvorena. Server nije potvrdio odjavu."));
      return;
    }
    prikaziPoruku("Odjava nije uspjela. Provjeri vezu i pokušaj ponovo.", true);
    dugme.disabled = false;
  }
}

// 11. Sadržaj ostaje skriven dok ne provjerimo prijavu.
async function pokreniAplikaciju() {
  if (!supabaseKlijent) {
    throw new Error("Supabase se nije učitao. Provjeri internetsku vezu.");
  }

  const korisnik = await dohvatiKorisnika();
  if (!korisnik) {
    if (stranica === "pregled") {
      pripremiPrijavu();
    } else {
      window.location.replace("index.html");
    }
    return;
  }

  prijavljeniId = korisnik.id;
  const aplikacija = document.querySelector("#aplikacija");

  // Ako se korisnik odjavi u drugoj kartici, sakrij i ovu stranicu.
  supabaseKlijent.auth.onAuthStateChange(function (dogadjaj, sesija) {
    if (!sesija || sesija.user.id !== prijavljeniId) {
      aplikacija.hidden = true;
      prijavljeniId = null;
      // Na kartici gdje je kliknuta odjava čekamo odgovor servera.
      if (odjavaUToku) {
        document.body.classList.add("provjera");
        document.querySelector("#pristup").hidden = false;
        document.querySelector("#provjera").textContent = "Odjavljujem te…";
      } else {
        window.location.replace("index.html");
      }
    }
  });

  const danas = new Date();
  document.querySelector("#danas").textContent = danas.toLocaleDateString("bs-BA", { dateStyle: "full" });

  if (stranica === "postavke") {
    document.querySelector("#email-korisnika").textContent = korisnik.email;
    document.querySelector("#odjava").onclick = odjava;
    pripremiPostavke();
  }
  if (stranica === "predmeti") {
    document.querySelector("#dodaj-predmet").onsubmit = posaljiPredmet;
  }
  if (stranica === "ciljevi") {
    document.querySelector("#obrazac-cilja").onsubmit = posaljiCilj;
  }

  // Učitaj cilj i ostale podatke prije nego što korisnik počne unositi izmjene.
  document.querySelector("#provjera").textContent = "Učitavam podatke…";
  if (!window.initSqlJs) throw new Error("SQLite se nije učitao. Provjeri internetsku vezu.");
  const izvjestaj = await napraviIzvjestaj();
  if (!prijavljeniId) return;
  document.body.classList.remove("provjera");
  document.querySelector("#pristup").hidden = true;
  aplikacija.hidden = false;
  await prikaziStranicu(izvjestaj);
}

function prikaziGreskuPokretanja(greska) {
  document.querySelector("#aplikacija").hidden = true;
  document.body.classList.add("provjera");
  document.querySelector("#pristup").hidden = false;
  document.querySelector("#provjera").textContent = greska.message;
  const ponovi = document.querySelector("#ponovi");
  ponovi.hidden = false;
  ponovi.onclick = function () {
    window.location.reload();
  };
}

// Pri povratku dugmetom Nazad ponovo provjeri prijavu.
window.onpagehide = function () {
  document.querySelector("#aplikacija").hidden = true;
};
window.onpageshow = function (dogadjaj) {
  if (dogadjaj.persisted) window.location.reload();
};

if (sistemskaTema.matches) document.documentElement.dataset.tema = "tamna";
pokreniAplikaciju().catch(prikaziGreskuPokretanja);
