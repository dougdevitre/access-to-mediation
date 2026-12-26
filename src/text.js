// The words around the pages and the tools, in English and in Spanish. The pages have their own words, in pages/
// and pages/es/. The names of the pages and what each tool is for are in places.js.

export const TEXT = {
  en: {
    menu: "Menu",
    steps: "Your steps",
    tools: "Tools to help you",
    forMediators: "For mediators",
    youAreHere: "You are here",
    inThisStep: "You are in this step",
    stepCount: (number, of) => `Step ${number} of ${of}`,
    backToStep: (number, name) => `Back to step ${number}: ${name}`,
    backTo: (name) => `Back to ${name}`,
  },
  es: {
    menu: "Menú",
    steps: "Sus pasos",
    tools: "Herramientas (en inglés)",
    forMediators: "Para mediadores (en inglés)",
    youAreHere: "Usted está aquí",
    inThisStep: "Usted está en este paso",
    stepCount: (number, of) => `Paso ${number} de ${of}`,
    backToStep: (number, name) => `Volver al paso ${number}: ${name}`,
    backTo: (name) => `Volver a ${name}`,
    toolNote: "Esta herramienta está en inglés. Si usa el traductor de su navegador, lo que escriba aquí puede enviarse a la empresa que traduce.",
  },
};

/** The other language, and what it calls itself. */
export const OTHER = { en: { lang: "es", name: "Español" }, es: { lang: "en", name: "English" } };
