export type CategoriaPiatto =
  | "amuse-bouche"
  | "antipasto"
  | "primo"
  | "secondo"
  | "pre-dessert"
  | "dessert"
  | "snack"
  | "altro";

export type Stagione = "primavera" | "estate" | "autunno" | "inverno" | "tutto anno";

export type StatoPiatto = "in sviluppo" | "in carta" | "sospeso" | "archiviato";

export type Ingrediente = {
  id: string;
  nome: string;
  quantita: number;
  unit: string;
  prep?: string; // es: "brunoise", "marinato 24h", "crudo"
  note?: string;
  allergenico?: boolean;
};

export type Piatto = {
  id: string;
  kitchenId: string;
  nome: string;
  categoria: CategoriaPiatto;
  stagione?: Stagione;
  stato: StatoPiatto;
  descrizione?: string;
  ingredienti: Ingrediente[];
  mepTasks?: string[];       // titoli dei task MEP collegati
  foto?: string;             // base64 o URL
  allergenico?: string[];    // es: ["glutine", "lattosio"]
  coperti?: number;          // porzioni base
  tempoPrep?: number;        // minuti
  createdAt: string;
  updatedAt: string;
  // per sync con app sala
  visibileInSala: boolean;
  prezzoSala?: number;
};
