# Strömbärande slinga i ett magnetfält

Projektet ska bli en interaktiv webbläsarillustration för undervisning. Elever ska kunna rotera en ideal rektangulär strömbärande slinga kring en valfri axel och undersöka hur slingans orientering i ett homogent magnetfält påverkar krafterna och det totala vridmomentet.

## Kör lokalt

Starta en webbserver i projektmappen.

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Öppna <http://localhost:8000>. Webbservern behövs för att sidan ska kunna läsa JavaScript-modulen och `content.json`.

## Funktioner

Dra åt vänster eller höger direkt i bilden för att vrida slingan kring den valda axeln. När bilden har tangentbordsfokus fungerar även vänster och höger piltangent. Knappen **Ändra betraktningsvinkel** växlar hur bilden reagerar på drag och piltangenter.

Sidovyn i xz-planet följer slingan. Vinkeln θ mäts mellan slingans plan och z-axeln. Vinkeln φ mäts mellan areavektorn och magnetfältet. För ett fält parallellt med z-axeln är φ = 90° − θ när areavektorn pekar delvis med fältet, och φ = 90° + θ när den pekar delvis mot fältet.

- Ändra rotationsaxeln och rotationsvinkeln för att variera vinkeln mellan slingans normal och magnetfältet.
- Visa kraftens riktning och storlek på var och en av slingans fyra sidor.
- Visa det totala vridmomentet kring slingans centrum och låt eleven jämföra kraftmetoden med areavektormetoden.

## Fysikalisk modell

L är långsidans längd och d är kortsidans längd. Slingans area är L · d.

Vid 0° rotation ligger slingan i yz-planet med areavektorn längs positiv x-riktning. Den förvalda rotationsaxeln är y-axeln och magnetfältet pekar längs positiv z-riktning.

Modellen utgår från en stel slinga med ett varv, konstant ström och ett homogent magnetfält i vakuum. Beräkningarna använder SI-enheter.

- **Kraftmetoden.** På sida i verkar kraften **Fᵢ** = I (**Lᵢ** × **B**), där **Lᵢ** är sidans längdvektor riktad med strömmen. Det totala vridmomentet är **τ** = Σᵢ (**rᵢ** × **Fᵢ**), där **rᵢ** går från slingans centrum till sidans mittpunkt.
- **Areavektormetoden.** Det totala vridmomentet är **τ** = I (**A** × **B**). Areavektorn **A** är vinkelrät mot slingan, har samma belopp som slingans area och följer högerhandsregeln för strömriktningen.

| Storhet | SI-enhet |
| --- | --- |
| Ström I | A |
| Längdvektor **Lᵢ** och lägesvektor **rᵢ** | m |
| Magnetisk flödestäthet **B** | T |
| Areavektor **A** | m² |
| Kraft **Fᵢ** | N |
| Vridmoment **τ** | N·m |

I det homogena fältet är nettokraften noll. Båda metoderna ger samma vridmoment, med beloppet IAB sin θ, där θ är vinkeln mellan areavektorn och magnetfältet.

## Projektets filer

Illustrationen använder vanlig HTML, CSS och JavaScript utan ramverk, byggsteg eller backend. Relativa filsökvägar gör att den kan publiceras på GitHub Pages.

| Fil | Innehåll |
| --- | --- |
| `physics.js` | Ekvationer i läsbara funktioner med kommentarer om enheter och antaganden. |
| `content.json` | All undervisningstext och alla etiketter. |
| `ui.js` | Reglage och grafik. |
| `styles.css` | Layout och utseende. |
| `index.html` | Sidans startpunkt. |
