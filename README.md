# GradeFlow

## Prvo pokretanje

1. Ako već imaš ocjene u staroj verziji, u Postavkama klikni na **Izvezi JSON** i sačuvaj kopiju prije zamjene fajlova.
2. U postojećem projektu zamijeni četiri HTML stranice i sadržaj fajlova `css/stil.css`, `js/podaci.js` i `js/aplikacija.js`. Zadrži svoj folder `.git`. Ako pokrećeš izdvojenu kopiju, otvori folder GradeFlowFinal iz arhive.
3. U VS Codeu klikni desnim dugmetom na `index.html` i izaberi **Open with Live Server**. Za prijavu i učitavanje biblioteka trebaš internet.
4. Ako je u Supabaseu uključena potvrda e-maila, otvori **Authentication → URL Configuration → Redirect URLs**. Dodaj tačnu adresu početne stranice iz preglednika, uključujući port i putanju do `index.html`. Na primjer, `http://127.0.0.1:5500/GradeFlowFinal/index.html`. Nakon objave dodaj i adresu na Vercelu sa završetkom `/index.html`.
5. Ako već imaš račun, prijavi se. Za novi račun izaberi **Registruj se**. Ako dobiješ poruku za potvrdu, otvori link iz e-maila.
6. U Postavkama provjeri svoj e-mail. Ako želiš prenijeti podatke iz starije verzije, koristi **Uvezi JSON**. Potvrdom uvoza zamjenjuješ podatke trenutno prijavljenog računa u tom pregledniku.

## Kako čitati kod

### Četiri HTML stranice

Svaka stranica prvo učita stil, zatim sql.js, Supabase, podaci.js i aplikacija.js. Oznaka `defer` omogućava da se skripte izvrše redom nakon čitanja HTML-a. Zato je Supabase dostupan kad se izvrši podaci.js. Atribut `data-page` govori JavaScriptu koju stranicu prikazuje.

- **index.html** sadrži obrazac za prijavu i registraciju te pregled ocjena. Atribut `hidden` skriva sadržaj aplikacije dok se prijava provjerava.
- **predmeti.html** sadrži obrazac za novi predmet. Oznaka `template` čuva primjer kartice koji JavaScript kopira za svaki predmet.
- **ciljevi.html** sadrži željeni prosjek, razliku i traku napretka.
- **postavke.html** prikazuje e-mail, odjavu, izbor teme, izvoz, uvoz i brisanje lokalnih podataka.

### JavaScript za prijavu

Počni od posljednjeg reda u **js/aplikacija.js**. Funkcija `pokreniAplikaciju()` poziva `dohvatiKorisnika()` iz **js/podaci.js**. Riječ `await` znači da ta funkcija sačeka rezultat prije nastavka.

1. Ako nema prijave, početna stranica prikazuje obrazac. Ostale stranice vraćaju korisnika na početnu.
2. Funkcija `pripremiPrijavu()` povezuje polja i dugmad. Varijabla `registracija` pamti koji obrazac koristiš. Komanda `preventDefault()` sprečava da preglednik sam pošalje obrazac i osvježi stranicu.
3. Funkcija `prijaviKorisnika()` koristi Supabase metodu `signInWithPassword`. Funkcija `registrujKorisnika()` koristi `signUp`. Ako registracija još nema sesiju, aplikacija prikazuje uputu za potvrdu e-maila.
4. Sesija je zapis koji omogućava da ostaneš prijavljen i nakon osvježavanja stranice. Funkcije `sacuvajSesiju`, `ucitajSesiju` i `obrisiSesiju` rade s bazom GradeFlowAuth u IndexedDB-u. Aplikacija ne sprema tvoju lozinku u SQLite.
5. Funkcija `dohvatiKljucBaze()` provjerava odgovara li sesija korisniku na otvorenoj stranici. Spaja tekst `gradeflow-db-` i korisnikov ID. To je ime zapisa u kojem se nalazi njegova baza.
6. Dugme **Odjavi se** čeka da se završe upisi, zatvara lokalnu sesiju i SQLite bazu. `onAuthStateChange` prati promjenu prijave i u drugim otvorenim karticama.

### Od unosa predmeta do ocjene

U Predmetima upiši Matematika i klikni na **Dodaj predmet**. Funkcija `posaljiPredmet()` uzima tekst iz polja i poziva `dodajPredmet()`. Nakon provjere naziva, SQL naredba `INSERT` upisuje novi red. SQLite sam dodjeljuje broj `id`. Vrijednosti se šalju zasebno na mjesta označena znakom `?`.

Funkcija `napraviKarticu()` prikazuje naziv predmeta i povezuje njegova dugmad. Odaberi 5 i klikni na **Dodaj ocjenu**. Funkcija `dodajOcjenu()` upisuje ocjenu i broj predmeta u polje `oznakaPredmeta`. Kada klikneš na 5, možeš je izmijeniti ili obrisati. Brisanje cijelog predmeta uklanja i njegove ocjene zbog pravila `ON DELETE CASCADE`.

### Gdje se šta čuva

Supabase Auth upravlja računom i prijavom. SQL biblioteka sql.js u pregledniku otvara SQLite bazu s tabelama `predmeti`, `ocjene` i `postavke`. Funkcija `izvrsiSQL()` izvršava upit. Funkcija `promijeniBazu()` raspoređuje upite redom. Poslije izmjene `sacuvajBazu()` sprema sadržaj baze u IndexedDB. Pri običnom čitanju podaci ostaju nepromijenjeni.

U odjeljku **Storage → IndexedDB** u Firefoxu možeš vidjeti baze GradeFlowAuth i GradeFlow. Odjava ostavlja ocjene na uređaju. Različiti računi imaju zasebne zapise, ali lokalna baza nije šifrirana. Osoba koja ima pristup tvom profilu preglednika može pregledati lokalne podatke. Na zajedničkom računaru koristi zaseban profil.

Prijava na drugom uređaju ili prelazak s lokalne adrese na Vercel neće automatski prenijeti ocjene. Za prijenos koristi izvoz i uvoz. Opcija **Obriši podatke** u Postavkama briše lokalnu evidenciju otvorenog računa i vraća početne postavke. Sam korisnički račun ostaje aktivan.

### Izračun i prikaz

`napraviIzvjestaj()` učita podatke, grupiše ocjene po predmetima i izračuna prosjeke. Ako iz matematike imaš 4 i 5, prosjek je 4,50 i procjena zaključne je 5. Ako iz fizike imaš 2, procijenjeni opći prosjek je (5 + 2) / 2 = 3,50. Grafikon prikazuje prosjek svih pojedinačnih ocjena pa je posljednja vrijednost (4 + 5 + 2) / 3 = 3,67.

`prikaziStranicu()` bira šta treba osvježiti. Funkcija `prikaziPregled()` popunjava tabelu, trake i nedavne ocjene. Funkcija `nacrtajGrafikon()` crta tačke i linije. Na stranici Ciljevi, funkcija `posaljiCilj()` provjerava vrijednost i pokreće spremanje.

### Izgled i pomoćni fajlovi

U **css/stil.css** prvi dio definiše boje za obje teme. Dijelovi 2 do 7 uređuju tekst, meni, kartice i dugmad. Dio 8 prilagođava raspored manjim ekranima, a dio 9 uređuje prijavu. Funkcija `prikaziTemu()` bira boje prema spremljenoj postavci. **slike/znak.svg** je logo. **.gitignore** govori Gitu koje lokalne fajlove treba preskočiti.

## Brza provjera

Dok si prijavljen, otvori konzolu pomoću F12. Ova naredba čita ocjene iz tvoje lokalne SQLite baze.

```js
console.table(await izvrsiSQL("SELECT * FROM ocjene ORDER BY id"));
```

Za provjeru odjave otvori Predmete u drugoj kartici istog preglednika. U prvoj otvori Postavke i klikni na **Odjavi se**. Obje kartice treba da prikažu prijavu.
