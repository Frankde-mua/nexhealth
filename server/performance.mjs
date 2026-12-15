// Compare complete persisted rows, not selected financial or clinical fields.
export function changedRows(rows,previous){return previous?rows.filter(row=>previous.get(row.id)!==JSON.stringify(row)):rows;}
export function snapshotRows(rows){return new Map(rows.map(row=>[row.id,JSON.stringify(row)]));}
