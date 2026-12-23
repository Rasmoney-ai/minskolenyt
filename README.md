# MinSkoleNyt

Lav en skoleavis i browseren. Ingen konto og ingen database. Det er den fælles udgave af SVSH NisseNyt: neutral, uden kodeord og med skolens eget navn, logo og farver.

## Læg den på nettet

**Med automatisk opdatering (sådan kører kodelaboratoriet.dk/minskolenyt):** Læg `server/index.php` i en mappe på et webhotel med PHP. Den henter selv `index.html` fra `main` her på GitHub og tjekker for nyt, når siden bliver besøgt. En ændring er ude efter højst cirka 10 minutter. Alt, hvad der kommer på `main`, går altså direkte på nettet.

**Foto fra mobil (valgfrit):** Læg `server/postkasse.php` i samme mappe. Så får billedfelterne en knap, der viser en QR-kode til telefonen. Filen skal lægges op i hånden og opdateres ikke af sig selv, for den kører på serveren. Slet den igen, eller sæt `$aaben = false`, så forsvinder knappen. Kræver HTTPS. Uden filen virker alt andet som før.

**Uden:** Upload `index.html`. Det er hele værktøjet, også skrifttyperne. Man kan også åbne filen direkte fra sin egen computer.

Link til elever, der kun skal skrive en artikel: `…/minskolenyt/#artikel`

## Sådan bruges den

1. **Start en ny avis**, og giv den navn, logo, farver og skrift.
2. Skriv **forsiden** og **artiklerne**. Avisen vises ved siden af. Klik på noget i avisen for at rette det.
3. Elever kan skrive på egne computere: **Skriv en artikel → Gem artiklen**. Læreren vælger **Hent elevartikler** og tager alle filerne på én gang.
4. **Gem avisen** laver en `.json`-fil, som kan åbnes igen på en hvilken som helst computer.
5. **Udgiv** laver en webavis i én fil, hvor man klikker sig ind på artiklerne, eller en PDF i avisspalter (via browserens printvindue).
6. **Ny udgave** beholder navn, logo og farver og tæller nummeret op.

## Data

- Avisen sendes ingen steder hen. Siden har en regel (Content-Security-Policy), der får browseren til at blokere forbindelser til andre adresser end dens egen.
- Undtagelsen er **Fra mobil**: Telefonen krypterer billedet (AES-GCM, 256 bit), før det sendes til postkassen. Nøglen står kun i QR-koden og når aldrig serveren. Billedet slettes, når computeren har hentet det. Bliver det ikke hentet, kan det ikke længere åbnes efter 15 minutter, og filen slettes, næste gang nogen åbner MinSkoleNyt. En QR-kode virker til ét billede.
- Kladden huskes i browseren (IndexedDB). Browseren kan rydde den, så gem altid som fil. På delte computere kan kladden slettes fra startsiden.
- Billeder gøres mindre og tegnes om, så GPS og andre skjulte oplysninger forsvinder. Gif'er bliver til stillbilleder.
- Skolen har selv ansvaret for det, den udgiver.
- Webhotellet kan føre en almindelig besøgslog, som for alle andre hjemmesider.

## Ret i koden

Ret filerne i `src/`, og kør `python3 byg.py`. Så bliver `index.html` bygget på ny. Ret ikke direkte i `index.html`.

| Fil | Indhold |
|---|---|
| `src/avis.css`, `src/avis.js` | Selve avisen: webmedie på skærmen, spalter på papir |
| `src/app.css`, `src/app.js` | Redaktionen og startsiden |
| `src/mobil.js`, `server/postkasse.php` | Foto fra mobil |
| `src/qrcode.js` | qrcode-generator af Kazuhiko Arase (MIT) |
| `src/eksempel.json`, `src/*.svg` | Eksempelavisen (opdigtet) |
| `fonts/` | Atkinson Hyperlegible, Bricolage Grotesque, Young Serif og Titan One (SIL Open Font License) |

## Ikke med endnu

Spiseseddel, video og flere, der skriver i samme avis på én gang.
