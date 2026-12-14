export type ReportRow={id:string;date:string;aid:string;code:string;currency:string;status:string;response:string;reason:string;simulation:string;gross:number;credits:number;paid:number;receipts:number;balance:number;age:number|null};
export type ReportGroup={label:string;currency:string;count:number;gross:number;credits:number;paid:number;receipts:number;balance:number};
export function claimReport(invoices:readonly unknown[],options?:{from?:string;to?:string;currency?:string;aid?:string;kind?:string;today?:string}):{rows:ReportRow[];groups:ReportGroup[]};
export function reportCsv(headers:string[],rows:(string|number|undefined|null)[][]):string;
