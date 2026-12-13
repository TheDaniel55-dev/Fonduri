# Change Log — Fonduri

## 1.16.0 · 13 decembrie 2026
### Economii: Flexibil și Locked (depozite la termen)
În Investiții → Economii ai acum un comutator Flexibil / Locked. Flexibil e contul de economii de până acum. La Locked adaugi depozite la termen cu nume, sumă, perioadă de 1–36 de luni, dobândă la scadență sau lunară, procent, impozit, data constituirii și data dobânzii (scadența). Toate se pot modifica. Dobânda și scadența se completează singure după grila Banca Transilvania pentru lei, verificată pe 11.12.2026: 1 lună 4,20%, 3 luni 4,75%, 6 luni 5,00%, 12 luni 5,40%, 24 de luni 5,85%, 36 de luni 6,25%. La plata lunară: 4,50%, 4,75% și 5,25%.
Fiecare depozit arată câte zile mai are, cât ai câștigat până azi și dobânda netă la scadență, calculată pe zile, cu impozitul de 10% reținut. Banii pleacă din fondul ales. La scadență scrii dobânda reală, apoi fie retragi banii în fond, fie prelungești depozitul, cu dobânda lăsată în depozit sau plătită în fond. O închidere se poate anula. Depozitele intră în valoarea totală, în raportul de investiții și, după încasare, în venitul pasiv. Backup-urile vechi se încarcă la fel.
### Venit pasiv: Honeygain și alte aplicații
Un tip de venit care se numește „Pasiv” sau „Honeygain” intră la venitul pasiv, în Investiții → Raport, în Statistici și în filtrul „Venit pasiv” din Istoric, lângă dobânzi și Earn.
### 25% / 50% / 75% / Max la crypto
La Cumpără și Vinde, sub cantitate apar butoanele 25%, 50%, 75% și Max. La cumpărare, procentul se ia din dolarii liberi. La vânzare, se ia din cât ai din moneda aleasă. Cealaltă sumă se completează după prețul de acum, iar tu o poți corecta după exchange. Max apare și la retragerea în lei, iar butonul „Tot” la retragerea din contul de economii.

## 1.15.7 · 13 decembrie 2026
### Butonul de import Earn merge
„Trec pe rapoarte și import” nu făcea nimic la portofoliile în care o vânzare veche folosise și monede din Earn-ul estimat. După scoaterea estimărilor, verificarea vânzărilor vechi dădea eroare, iar eroarea nu era afișată. Acum vânzările de dinainte de trecerea pe rapoarte nu se mai verifică din nou. Cantitățile se aliniază oricum cu exchange-ul la import, iar vânzările noi se verifică în continuare ca până acum.
Dacă importul nu se poate face, apare ecranul „Importul nu s-a făcut”, cu motivul. Copia automată se salvează fără istoricul prețurilor, care se descarcă din nou, ca să încapă în memoria telefonului. Dacă tot nu e loc, aplicația te întreabă înainte să continue fără copie.

## 1.15.6 · 13 decembrie 2026
### Fișierul ales nu se mai pierde
Când alegeai un raport Earn din Files, aplicația nu făcea nimic și nu afișa niciun mesaj. Cauza: pe Investiții și Acasă, prețurile live redesenează ecranul la câteva secunde. Dacă se redesena cât era deschis Files, butonul de încărcare era înlocuit și fișierul ales se pierdea. Acum alegerea fișierului folosește un câmp care nu se redesenează, așa că importul pornește mereu și afișează „Citesc fișierul…” și rezumatul. Aceeași reparație s-a aplicat și la importul de backup din Setări.
### Fără zoom
Aplicația nu mai poate fi mărită cu două degete sau cu dublu-tap și nu se mai mărește singură când scrii într-un câmp. Ecranul rămâne fix, ca la o aplicație nativă.

## 1.15.5 · 13 decembrie 2026
### Rezultatul importului Earn
După import se deschide ecranul „Import reușit”. Vezi perioada, câte recompense noi au intrat și câte erau deja importate și au fost sărite, mutările Spot ↔ Earn, pozițiile Earn și dacă s-a salvat copia de siguranță. Vezi și recompensele adăugate pe monedă și cantitățile aliniate, de la cât la cât. Dacă raportul era deja importat, ecranul spune „Nimic nou”. Cât se citește fișierul, apare „Citesc fișierul…”. Pe ecranul Earn rămâne un rezumat al ultimului import, cu data și ora.
### Fără import din clipboard
Butonul „Lipesc din clipboard” și scurtătura „Fonduri raport” au fost scoase. iPhone-ul nu dă aplicației fișierul copiat. Rapoartele se încarcă din „Încarc rapoartele”, cu unul sau mai multe fișiere deodată.

## 1.15.4 · 13 decembrie 2026
### Raportul Earn prin scurtătura „Fonduri raport”
iPhone-ul nu dă aplicației fișierul copiat din Files, ci doar numele lui. Ca să lipești totuși fișierul, alegi raportul în Files, apoi Share → scurtătura „Fonduri raport”. Scurtătura transformă fișierul în text și îl copiază. În „Lipește raportul Earn” ții apăsat și alegi Paste, sau apeși „Lipesc din clipboard”. Aplicația recunoaște textul ca fișier Excel, poate fi și mai multe fișiere deodată, și deschide rezumatul obișnuit. Când lipirea aduce doar numele fișierului, mesajul spune asta și ce poți folosi în loc.

## 1.15.3 · 13 decembrie 2026
### Modifici fondul unei cheltuieli
Când deschizi o cheltuială ca s-o modifici, apare rândul „Plătit din fondul”. Poți muta cheltuiala în alt fond, de exemplu o plată Apple Pay aprobată în fondul greșit. Până acum fondul ales la modificare era ignorat și cheltuiala rămânea în fondul vechi. Soldurile se mută corect, iar plata rămâne marcată ca importată.
### Modifici tipul unui venit
La modificarea unui venit, tipul ales (Salariu, Extra etc.) se salvează acum și venitul se reîmparte după procentele noului tip. Se păstrează și suma în euro, dacă venitul a fost primit în euro.

## 1.15.2 · 13 decembrie 2026
### Fișierul raportului Earn, lipit din clipboard
În fereastra „Lipește raportul Earn” e un chenar nou. În Files ții apăsat pe raport și alegi Copy, poți copia și ambele fișiere deodată. Apoi ții apăsat în chenar și alegi Paste. Aplicația citește fișierul Excel direct, la fel ca la „Încarc rapoartele”, și îți arată același rezumat înainte de import. Butonul „Lipesc din clipboard” încearcă întâi fișierul copiat, apoi textul copiat, apoi deschide chenarul.

## 1.15.1 · 13 decembrie 2026
### Raport Earn lipit din clipboard
Lângă „Încarc rapoartele” e butonul „Lipesc din clipboard”. Copiezi rândurile raportului Earn (Time, Product, Type, Quantity, Coin), din tabel sau din previzualizarea fișierului, iar aplicația le citește direct din clipboard. Dacă telefonul nu permite citirea, se deschide un câmp în care lipești textul. Poți lipi Flexible și Locked unul după altul. Rândurile trec prin același rezumat ca fișierele și nu se dublează cu ce ai importat deja.
### Prețul mediu se aliniază implicit
Când importul are tabelul Solduri, opțiunea „Aliniază și prețul mediu” e bifată de la început, ca profitul din aplicație să fie cel de pe exchange. O poți debifa înainte de import.

## 1.15.0 · 13 decembrie 2026
### Earn din rapoarte, fără estimări
Earn nu mai calculează recompense din APR și nu mai are auto-subscribe. În Investiții → Earn încarci rapoartele Earn Flexible și Locked de pe exchange, amândouă deodată, sau un fișier de import pregătit. Income devine recompensă reală, cu data exactă și cu valoarea din ziua în care ai primit-o, luată din istoricul prețurilor. Subscribe și Redeem sunt mutări între Spot și Earn, nu venit. Un rând care apare în două rapoarte intră o singură dată.
Ecranul Earn arată soldurile din ultimul instantaneu, perioada rapoartelor, recompensele reale pe monedă și pe lună și dobânda cumulată. Antetul rapoartelor, cu datele contului, nu se citește și nu se salvează.
### Trecerea pe rapoarte, cu backup
La primul import, pozițiile Earn vechi se opresc și rămân doar în istoric. Recompensele estimate și diferențele vechi de verificat ies din calcule și apar în istoric ca „înlocuite de raport”. Recompensele confirmate de dinaintea perioadei raportului rămân. Înainte de schimbare aplicația păstrează o copie a datelor pe telefon, cu buton de restaurare în Earn, și îți propune un backup cu parolă.
Dacă fișierul are și tabelul Solduri, cantitățile de monede se aliniază cu exchange-ul printr-o corectură, nu ca venit. Prețul mediu se aliniază doar dacă bifezi asta. Backup-urile vechi se încarcă la fel ca înainte.
### Memento lunar
La început de lună, pe Acasă apare „Încarcă raportul Earn pentru luna trecută”. Cardul rămâne până imporți un raport care acoperă toată luna.

## 1.14.0 · 12 decembrie 2026
### Calculator: cât trebuie să câștig
Pe ecranul Fonduri, butonul „Cât trebuie să câștig?” deschide un calculator. Îl găsești și în formularul de venit, sub împărțire. Scrii suma pe care vrei s-o cheltui și alegi fondul, implicit Cheltuieli. Calculatorul ia soldul de acum, vede cât lipsește și îți spune cât trebuie să câștigi.
Varianta Simplu arată suma pentru fiecare tip de venit, de exemplu Salariu și Extra. Varianta Complex pornește de la un venit pe care îl primești sigur, apoi arată cât mai trebuie dintr-un alt tip de venit și unde merg acei bani. Calculul folosește exact procentele din Setări → Venituri, inclusiv partea care merge întâi în fondurile pe minus, și este corect până la ban. Calculatorul nu salvează nimic.
### Convert, ca pe exchange
În Investiții → Crypto, butonul Convert trece direct o monedă în alta, de exemplu din USDC într-o monedă sau dintr-o monedă în alta. Scrii ce dai și ce primești, ca în ecranul Confirm Order. Butoanele 25%, 50% și Max completează cantitatea dată din ce ai, iar aplicația arată cursul în ambele sensuri. Convertul nu are comision separat.
Din dolari, convertul se socotește ca o cumpărare. În dolari, se socotește ca o vânzare. Între două monede, vânzarea și cumpărarea se fac la valoarea în $, pe care o scrii sau o ia aplicația după prețul de acum. În acest caz, costul în lei trece pe moneda nouă. Convertul apare în Istoric crypto și Earn, cu butoanele Modifică și Șterge, și trece prin aceleași verificări ca vânzările. Backup-urile vechi nu se schimbă.

## 1.13.2 · 28 noiembrie 2026
### Regulile merg până alegi cardul principal
Cât timp în Setări → Plăți automate nu este ales cardul principal, o plată la un comerciant cu regulă de intrare directă intră direct în tranzacții, chiar dacă scurtătura trimite numele cardului. După ce alegi cardul principal, intră direct doar plățile făcute cu el, iar celelalte carduri așteaptă în De aprobat.

## 1.13.1 · 27 noiembrie 2026
### Regulile merg și când nu se știe cardul
Când scurtătura de pe iPhone nu trimite numele cardului, o plată la un comerciant cu regulă de intrare directă, de exemplu Lidl sau Kaufland, intră direct în tranzacții, cu categoria și fondul regulii. Comercianții noi și plățile în altă monedă așteaptă în continuare în De aprobat. Când cardul este trimis, regula rămâne cea de dinainte: intră direct doar plățile cu cardul principal.

## 1.13.0 · 27 noiembrie 2026
### Plățile din Apple Pay, cu listă de aprobare
Fonduri poate primi plățile făcute cu Apple Pay, trimise de o automatizare din Comenzi rapide prin orașul DSL. Pe cardul principal, un comerciant care are regulă cu intrare directă devine cheltuială în categoria și fondul regulii. Restul așteaptă în lista De aprobat: plățile cu alte carduri, comercianții noi și plățile în altă monedă. Aceeași plată nu intră de două ori. Dacă ai trecut-o deja de mână în aceeași zi, cu aceeași sumă, lista te avertizează.
În De aprobat alegi categoria și fondul, apoi aprobi sau ștergi plata. „Aprobă mereu” ține minte comerciantul, cu categoria și fondul alese, iar plățile următoare de la el, făcute cu cardul principal, intră singure. O plată în dolari se poate trece direct ca depunere crypto, cu suma și data deja completate.
### Plățile de aprobat pe Acasă
Pe Acasă apare un card cu numărul plăților de aprobat și suma lor. Dacă o plată așteaptă de mai mult de 3 zile, cardul arată asta. Numărul de zile se schimbă din setări.
### Setări → Plăți automate
Aici alegi cardul principal, după numele din Wallet sau dintre cardurile văzute deja, și numărul de zile pentru atenționare. Tot aici vezi, adaugi, modifici și ștergi regulile. Regulile de început acoperă lanțuri mari de magazine, farmacii și transport. Nu contează literele mari, spațiile sau diacriticele. Butonul de plată de test pune o plată de 1 leu în De aprobat, ca să încerci lista.
Primirea de la oraș funcționează după ce actualizezi și orașul. Până atunci aplicația nu se schimbă. Backup-urile vechi primesc singure regulile de început și o listă goală.

## 1.12.1 · 27 noiembrie 2026
### Mesajul corect la bancnote
În Pușculiță, după ce adaugi sau scoți bancnote, mesajul de sus scria de exemplu „+1 20 lei”, care se citea ca 120 lei, indiferent câte bancnote puneai. Acum arată câte bucăți, valoarea și câte ai în total, de exemplu „Pus deoparte 5 × 20 lei = 100 lei · ai 12 buc.”. Mesajul e la fel la butoanele + și − și la Adaugă mai multe. La euro arată suma în euro. Datele din pușculiță nu se schimbă.

## 1.12.0 · 23 noiembrie 2026
### Sincronizare automată cu orașul
Fonduri trimite singur portofoliul către Orașul DSL, prin Tailscale, fără QR și fără confirmare. Trimiterea pornește când deschizi sau redeschizi aplicația, după deblocare, și la un minut după ce modifici ceva. Se trimite doar dacă s-a schimbat ceva, sau o dată pe zi. Dacă Tailscale e oprit sau PC-ul nu răspunde, aplicația nu te deranjează și încearcă la următoarea deschidere. În Setări → Orașul DSL vezi ultima sincronizare reușită, motivul ultimei încercări nereușite și butonul Trimite acum.
Asocierea se face o singură dată. În aplicația orașului generezi o cheie de asociere, o lipești în Setări → Orașul DSL și apeși Asociază. Telefonul își creează o cheie proprie care nu poate fi exportată, iar orașul primește doar partea ei publică. Fiecare trimitere este semnată cu această cheie și merge criptată prin Tailscale. Adresa orașului rămâne doar pe telefon. Pleacă aceleași date ca înainte: soldurile fondurilor, monedele și pozițiile Earn. Istoricul complet rămâne pe telefon. Dezasocierea oprește trimiterile.
### Sincronizarea prin QR mutată la final
Scanarea QR-ului din oraș merge doar pe același Wi-Fi, iar orașul nu mai ascultă pe Wi-Fi. Butonul a fost mutat sub „Sincronizarea veche prin QR”, cu această explicație. Asocierea veche și cheia salvată nu se schimbă.

## 1.11.1 · 23 noiembrie 2026
### Butonul Calculator de dobândă se apasă
Pe ecranul Economii, la un cont configurat, butonul Calculator de dobândă apărea doar ca text, iar apăsarea lui nu făcea nimic. Acum este un buton întreg sub Depun, Retrag și Corectez și deschide calculatorul.

## 1.11.0 · 23 noiembrie 2026
### Calculator de dobândă în Economii
Pe ecranul Economii, butonul Calculator de dobândă deschide un calculator cu trei moduri. Cât câștig arată câștigul net pe zi, pe săptămână, pe lună și pe an pentru o sumă. Depun arată soldul după o perioadă cu depuneri lunare sau săptămânale, cât ai depus și câtă dobândă ai primit, cu un grafic și un tabel pe ani sau pe luni. Țintă calculează de ce sumă ai nevoie ca să câștigi un anumit venit sau cât trebuie să depui ca să ajungi la o sumă.
Calculatorul pornește cu dobânda, impozitul și soldul contului și folosește aceeași regulă ca acesta: dobândă zilnică, primită lunar în ziua plății și adăugată la sold, cu impozitul reținut. Poți schimba dobânda doar în calculator, fără să modifici contul. Calculatorul nu salvează nimic.

## 1.10.0 · 22 noiembrie 2026
### Setări din orice ecran
Iconița de setări apare acum pe toate ecranele: Acasă, Fonduri, Investiții, Statistici, Istoric și Istoric crypto și Earn. Butonul Înapoi din Setări te întoarce în ecranul din care ai venit.
### Setările potrivite ecranului, primele
Când deschizi Setările dintr-un ecran, sus apar întâi grupurile care țin de el, sub titlul „Pentru …”, apoi restul. De exemplu, din Crypto vezi întâi Crypto și exchange-ul, apoi Valute în Investiții. Din Economii vezi întâi contul de economii, iar din Statistici categoriile și luna financiară. Butonul „Arată în ordinea obișnuită” revine la lista completă, în ordinea de dinainte.

## 1.9.0 · 22 noiembrie 2026
### Prețul monedelor foarte ieftine
Prețul pe bucată se afișează cu destule zecimale și la monedele de fracțiuni de cent, de exemplu 0,000003463 $ în loc de 0,0000 $. Regula se aplică în formularul de cumpărare și vânzare, la detaliile fiecărei monede și în graficul ei. Sumele de peste un dolar rămân cu două zecimale.
### Valută separată pentru crypto și economii
În Setări → Valute în Investiții alegi separat valuta pentru Total și Raport, pentru Crypto și Earn și pentru contul de economii. De exemplu, crypto în dolari și economiile în lei. O zonă lăsată pe „Ca la total” urmează valuta generală. În Raport, blocul fiecărei investiții folosește valuta zonei lui. Setările vechi rămân valabile pentru toate zonele.
### Modifici sau ștergi operațiunile crypto din istoric
În Istoric crypto și Earn, cumpărările, vânzările, depunerile și retragerile au butoanele Modifică și Șterge. Modificarea deschide formularul completat și înlocuiește operațiunea veche, iar depunerile și retragerile își actualizează și mișcarea din fonduri. Operațiunea modificată arată data modificării.
Dacă schimbarea ar lăsa o vânzare ulterioară fără monede sau o poziție Earn fără acoperire, nu se salvează nimic și primești un mesaj cu ce lipsește. Ștergerea unei depuneri crypto din lista de tranzacții trece prin aceeași verificare. Auto-subscribe ajustează Earn-ul după modificare.

## 1.8.0 · 10 noiembrie 2026
### Auto-subscribe pe fiecare monedă în Earn
În Investiții → Earn, cardul Auto-subscribe are un comutator pentru fiecare monedă din portofoliu, iar USDT și USDC apar împreună. La pornire introduci APR-ul Flexible. Tot ce e liber în Spot din moneda respectivă trece imediat în Earn Flexible. Cumpărările următoare intră automat, iar vânzările se scot automat din Earn.
Recompensa zilnică se adaugă la suma care produce. La fiecare transfer automat, recompensa de până atunci este salvată ca recompensă Earn estimată, fără să se schimbe ziua de plată. În venitul pasiv, aceste recompense apar la Earn estimat până când confirmi soldul real din poziție. Transferurile, pornirea și oprirea apar în Istoric crypto și Earn. Oprirea nu scoate nimic din Earn. O poziție Locked nouă din aceeași monedă micșorează automat partea Flexible.
### Pun în Earn după miezul nopții
Între 00:00 și 02:00, adăugarea unei poziții Earn cu data de azi era respinsă cu mesajul că data este în viitor. Data de azi folosește acum ora curentă, iar o dată trecută începe la miezul nopții, ora României.

## 1.7.0 · 9 noiembrie 2026
### Salvează direct din tastatură
La Tranzacție nouă, butonul Salvează ocupă ultima coloană a tastaturii și arată suma introdusă. Butonul rămâne vizibil fără derulare la cheltuieli, venituri, retrageri din fond și mutări.
Nota și data sunt pe un singur rând sub tastatură. Data apare scurt, de exemplu „Azi, 14:30”. La atingere se deschide selectorul de dată al telefonului. Pe ecranele mici, tastele și spațiile sunt puțin mai compacte.
### Un singur câștig total la crypto
Cardul crypto afișează câștigul total față de banii depuși, în locul celor două valori separate în lei și dolari. Secțiunea „De unde vine” împarte câștigul în prețul monedelor, recompensele Earn, vânzările încasate, comisioanele la depunere și efectul cursului dolarului cu corecturile manuale. Componentele adunate dau totalul.
### Valută principală și secundară
Setări → Valute în Investiții permite alegerea valutei principale și a celei secundare: lei, dolari sau euro. Valuta secundară poate fi dezactivată. Alegerea se aplică la raport, crypto, Earn și economii, la cursul BCE din ziua curentă. Cursul euro se descarcă împreună cu cel al dolarului. Backupurile vechi pornesc cu lei ca valută principală și dolari ca valută secundară.

## 1.6.3 · 5 noiembrie 2026
### Tastatura rămâne pe loc la venituri
Împărțirea între fonduri are spațiu rezervat înainte să introduci prima cifră. Dacă ai multe fonduri, poți derula în interiorul împărțirii.
### Scurtături cu nume și sumă
Poți salva configurația din formular separat sau odată cu tranzacția. Selectarea unei scurtături completează suma, tipul, fondurile, nota și opțiunile euro. Data este cea curentă. Scurtăturile vechi care nu conțin o sumă cer introducerea ei.
### Feedback discret la apăsare
La navigarea între pagini, conținutul apare gradual timp de 140 ms. Tastele și butoanele schimbă discret culoarea la apăsare. Tranzițiile noi respectă preferința de mișcare redusă.

### Verificarea actualizărilor din Setări
Butonul de lângă versiune caută o actualizare și reîncarcă aplicația când există o versiune nouă. Afișează un mesaj dacă versiunea este actuală sau dacă lipsește conexiunea.

## 1.6.2 · 5 noiembrie 2026
### Istoricul versiunilor în Setări
Deschide Change Log și apasă pe titlul unei modificări pentru detalii. Istoricul este inclus în copia offline a aplicației.
### Regula pentru actualizări
Codex și Claude au instrucțiuni în proiect să citească istoricul înainte de lucru și să adauge aici fiecare schimbare publicată.

## 1.6.1 · 5 noiembrie 2026
### Previzualizarea depunerilor
Suma primită și comisionul se actualizează în timpul tastării, inclusiv pentru sume cu virgulă zecimală. Un răspuns întârziat pentru altă dată nu mai înlocuiește cursul selectat.

## 1.6.0 · 5 noiembrie 2026
### Istoric crypto și Earn
Depunerile, cumpărările, vânzările, corecturile și mișcările între Spot și Earn apar într-un istoric căutabil după dată, monedă sau operațiune.
### Recompense separate de corecturi
Corecturile de sold și transferurile sunt separate de recompensele confirmate. Diferențele ambigue din backupurile vechi se pot clasifica din Setări.
### Corecturi de sold și de preț mediu
Corecturile de fonduri și crypto se găsesc în Setări. Modificarea exclusivă a prețului mediu păstrează cantitatea și calendarul Earn.
### Sugestii pentru monede
După trei caractere, formularele sugerează monede după simbol sau nume. Catalogul local funcționează și offline.
### Tastatură stabilă
La tranzacții se actualizează previzualizarea. La cheltuieli, tastatura numerică actualizează suma și păstrează nota introdusă.
### Sincronizare cu Orașul DSL
Telefonul scanează QR-ul temporar din oraș. Aprobarea cu cheia de acces permite transferul criptat al portofoliului prin rețeaua locală.

## 1.5.0 · 3 noiembrie 2026
### Dobândă și venit pasiv
Economiile urmăresc perioadele de plată și dobânda calculată pe sold zilnic. Raportul include venitul pasiv.
### Corecturi de import
Au fost introduse corecturi pentru solduri, cantități și costuri crypto. Câmpurile de corectare a monedelor au primit etichete explicite.
