export function MethodologyTab() {
  return (
    <article className="tab-document methodology">
      <p className="eyebrow">Metodología</p>
      <h2>Cómo se construye la auditoría</h2>
      <p>
        El cálculo parte del salario bruto anual y aplica bases máximas de cotización, tipos de Seguridad Social,
        MEI, cuota de solidaridad cuando procede, reducciones del rendimiento del trabajo, mínimos personales,
        deducciones SMI y límite legal de retención.
      </p>
      <h3>Inflación real</h3>
      <p>
        La comparativa de poder adquisitivo usa el multiplicador IPC acumulado hacia 2026 para expresar importes
        históricos en euros comparables.
      </p>
      <h3>Trazabilidad</h3>
      <p>
        Cada consulta muestra el dataset, año fiscal y partidas aplicadas para que el resultado sea verificable.
      </p>
    </article>
  );
}
