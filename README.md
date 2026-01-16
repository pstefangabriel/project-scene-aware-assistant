# Real-Time Scene-Aware Assistant for Blind People using TinyVLM 
## Componenta echipei
Pintilie	Stefan-Gabriel	IR	MIRPR	
Prodan	Robert-Alexandru	IR	MIRPR	
Sandru	Stefan-Tiberius	    IR	MIRPR	
Sampalean	Sorin-Ioan	    IE	PPI
Cotîrlă	Darius-Alexandru	IE	PPI
## Descrierea problemei  
Persoanele cu deficienţe de vedere se confruntă cu limitări serioase în navigarea independentă, percepţia mediului înconjurător şi interacţiunea cu spaţii necunoscute sau dinamice (ex. urbane, clădiri, trotuare, zone pietonale). Scopul acestui proiect este să dezvolte un sistem de asistenţă vizuală în timp real, bazat pe inteligenţă artificială, care să genereze *descrieri ale scenei* – incluzând elemente statice şi dinamice – şi să permită utilizatorului să interacţioneze mai complet şi mai sigur cu mediul înconjurător.

## Ce anume se rezolvă  
- Detectarea şi interpretarea elementelor relevante dintr-o scenă (ex: trotuar, curbă, obstacol, trecere de pietoni, vehicul care se apropie, biciclist, semn de circulaţie) în timp real.  
- Generarea de descrieri în limbaj natural care să informeze persoana nevăzătoare asupra ceea ce se găseşte în proximitate, direcţiei de deplasare, obstacolelor potenţiale, indicatorilor relevanţi.  
- Furnizarea de răspunsuri la întrebări vizuale („Ce este în faţa mea?”, „Există obstacol înainte?”, „Unde este ieşirea?”) şi suport pentru navigare de zi cu zi sau în spaţii necunoscute.  
- Adaptarea la dispozitive cu resurse limitate (smartphone, ochelari inteligenţi, dispozitive portabile) prin utilizarea unui model compact precum TinyVLM.

## De ce este important  
- Contribuie la incluziunea socială şi digitală a persoanelor cu deficienţe de vedere, oferind o autonomie sporită în mediul urban sau casnic.  
- Reducerea riscului de accidente, îmbunătăţirea orientării şi a încrederii în deplasare.  
- Permite utilizarea tehnologiei AI într-un mod practic, scalabil şi accesibil (prin model compact, optimizat pentru dispozitive edge).  
- Demonstrează aplicabilitatea avansată a modelelor vision-language (VLM) pentru asistenţă reală, nu doar cercetare.

## Cine sunt utilizatorii  
- Persoane nevăzătoare sau cu deficienţă vizuală severă care au nevoie de suport pentru navigare, orientare şi percepţie a mediului.  

## Datele de intrare şi ieşire  
### Date de intrare  
- Flux video sau imagini captate în timp real de o cameră (smartphone, ochelari, cameră montată la nivelul corpului) – imaginie RGB (posibil stereo) sau clip video.  
- Posibil: informaţii de adâncime (depth map), posesie a camerei, date senzoriale auxiliare (accelerometru, giroscop) – dacă sunt disponibile.  
- Contextul utilizatorului (ex: „mă aflu într-un trotuar urban”, „în interiorul unei clădiri”), optional.  
- Întrebări vizuale puse de utilizator („Ce este înainte?”, „Există obstacol?”) – text/speech.

### Date de ieşire  
- Text / limbaj natural: descrierea scenei („În faţa ta, la aproximativ 2 metri, se află un stâlp metalic lângă curbă…”).  
- Feedback audio/vocal: sistemul poate citi descrierea în mod auditiv.  
- Semnalizare de alertă: dacă sistemul detectează obstacol iminent sau scenariu de risc („Vă atenţionez: biciclist care se apropie din dreapta.”).  
- Răspuns la întrebări: textual sau vocal („Da — există o trecere de pietoni la 5 metri spre stânga.”).  

## Măsurarea performanţei  
Pentru evaluarea performanţei sistemului AI vom considera următorii indicatori:  
- *Acurateţea descrierii scenei*: procentul de elemente detectate & descrise corect într-o scenă (ex: obstacol, curbă, semn).  
- *Recall & Precision* pentru detectarea obiectelor/obstacolelor relevante din scenă.  
- *Timpul de latenţă (inferenţă în timp real)*: timpul mediu de la captarea imaginii la generarea descrierii (target: < x ms).  
- *Robusteţe în medii diferite*: performanţă menţinută în condiţii de lumină variabilă, aglomeraţie, exterior/ interior.  
- *Rate de eroare critice*: situaţii în care sistemul nu avertizează sau descrie greşit un obstacol, cu potenţial risc pentru utilizator.