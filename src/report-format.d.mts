export function money(value:number|null,currency?:string):string;
export function heading(k:string):string;
export function display(k:string,v:any,row:any,currency:string,exporting?:boolean):string;
export function saleRows<T extends Record<string,any>>(rows:T[]):(T & {costCents:number|null;outstandingCents:number;margin:number|null})[];
