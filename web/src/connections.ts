/** The routes in and out of DEXPI. A route becomes clickable work once `ready` is true. */
export type AppId = "pdf" | "visio" | "autocad";
export type Direction = "in" | "out";
export interface Connection {
  app: AppId;
  direction: Direction;
  name: string;
  /** short file mark on the tile */
  mark: string;
  ready: boolean;
  summary: string;
  steps: string[];
  limits: string[];
}

export const CONNECTIONS: Connection[] = [
  {
    app: "pdf",
    direction: "in",
    name: "PDF",
    mark: "PDF",
    ready: true,
    summary: "Tekening laten lezen, controleren en omzetten",
    steps: [],
    limits: [],
  },
  {
    app: "visio",
    direction: "in",
    name: "Visio",
    mark: "VSDX",
    ready: false,
    summary: "Visio-tekening omzetten",
    steps: [
      "Je kiest een Visio-bestand (.vsdx), van onszelf of van een klant of leverancier.",
      "De app leest de vormen, teksten en verbindingen.",
      "Onbekende vormen koppel je één keer aan een DEXPI-klasse; die keuze blijft bewaard voor dezelfde tekenstijl.",
      "Je controleert het resultaat en slaat het op als DEXPI-bestand.",
    ],
    limits: ["Het oude .vsd-formaat moet eerst in Visio als .vsdx worden opgeslagen."],
  },
  {
    app: "autocad",
    direction: "in",
    name: "AutoCAD",
    mark: "DXF",
    ready: false,
    summary: "2D-tekening omzetten",
    steps: [
      "Je kiest een 2D-tekening, van onszelf of van een klant of leverancier.",
      "De app leest de blokken, attributen, lagen en lijnen.",
      "Onbekende blokken koppel je één keer aan een DEXPI-klasse; die keuze blijft bewaard voor dezelfde tekenstijl.",
      "Je controleert het resultaat en slaat het op als DEXPI-bestand.",
    ],
    limits: ["DXF komt eerst. Voor DWG is een extra omzetter nodig die nog gekozen moet worden.", "Plant 3D-bestanden vallen buiten deze koppeling."],
  },
  {
    app: "pdf",
    direction: "out",
    name: "PDF",
    mark: "PDF",
    ready: false,
    summary: "Tekening als PDF opslaan",
    steps: ["Je kiest een DEXPI-bestand.", "De app zet de DEXPI-tekening op het juiste papierformaat.", "Je downloadt een PDF met scherpe lijnen en doorzoekbare tekst."],
    limits: ["De PDF toont de DEXPI-tekening, niet een kopie van de oorspronkelijke PDF."],
  },
  {
    app: "visio",
    direction: "out",
    name: "Visio",
    mark: "VSDX",
    ready: false,
    summary: "Bewerkbare Visio-tekening maken",
    steps: [
      "Je kiest een DEXPI-bestand.",
      "De app maakt er Visio-vormen van, met tag, klasse en aansluitpunten.",
      "Je downloadt een .vsdx en een lijst van wat niet kon worden overgezet.",
    ],
    limits: ["Leidingen die meebewegen met een verplaatst symbool moeten nog in Visio zelf worden getest."],
  },
  {
    app: "autocad",
    direction: "out",
    name: "AutoCAD",
    mark: "DXF",
    ready: false,
    summary: "Bewerkbare 2D-tekening maken",
    steps: [
      "Je kiest een DEXPI-bestand.",
      "De app maakt er blokken met attributen en leidingen op eigen lagen van.",
      "Je downloadt een .dxf en een lijst van wat niet kon worden overgezet.",
    ],
    limits: ["DXF komt eerst. DWG vraagt een extra omzetter die nog gekozen moet worden.", "Er komt geen Plant 3D-bestand uit."],
  },
];

export const routeName = (c: Connection) => (c.direction === "in" ? `${c.name} → DEXPI` : `DEXPI → ${c.name}`);
export const findConnection = (app: string | null, direction: string | null) => CONNECTIONS.find((c) => c.app === app && c.direction === direction);
