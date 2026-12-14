export function daysRemaining(expires?:string|null,today?:string):number|null;
export function monitoringStatus(p:{verified:boolean;licence:null|{expires:string|null;effectiveStatus:string}},today?:string):string;
export function matchesStatus(p:{verified:boolean;licence:null|{expires:string|null;effectiveStatus:string}},status:string,today?:string):boolean;
