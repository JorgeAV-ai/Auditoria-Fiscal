export function SourcesTab() {
  return (
    <article className="tab-document sources">
      <p className="eyebrow">Fuentes y límites</p>
      <h2>Notas de uso</h2>
      <p>
        Este proyecto tiene fines educativos, divulgativos y de análisis económico. Los resultados son orientativos
        y no sustituyen asesoramiento fiscal, laboral o jurídico profesional.
      </p>
      <ul className="source-list">
        <li>Parámetros fiscales y laborales codificados en el motor Python del repositorio.</li>
        <li>IPC anual acumulado definido en el módulo macroeconómico del proyecto.</li>
        <li>Rango salarial auditado: 0 EUR a 100000 EUR, euro a euro.</li>
      </ul>
    </article>
  );
}
