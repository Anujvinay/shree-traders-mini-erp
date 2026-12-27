export type Role='admin'|'sales';
export type User={id:string;name:string;email:string;role:Role};
export type Customer={_id:string;name:string;email?:string;phone:string;address?:string;gstin?:string;stateCode:string;active?:boolean};
export type Product={_id:string;name:string;sku:string;description?:string;unit:'Pcs'|'Kg'|'Box';price:number;gstRate:number;stock:number;reorderLevel:number;active?:boolean};
export type OrderLine={product:string;name?:string;sku?:string;quantity:number;unitPrice:number;gstRate:number;taxable?:number;tax?:number;total?:number};
export type Order={_id:string;orderNumber?:string;customer:Customer|string;lines:OrderLine[];placeOfSupply:string;status:'draft'|'confirmed'|'invoiced'|'cancelled';subtotal:number;tax:number;total:number};
export type Invoice={_id:string;invoiceNumber:string;order:Order|string;issuedAt:string;subtotal:number;cgst:number;sgst:number;igst:number;total:number;amountInWords:string;seller:{name:string;address:string;stateCode:string};buyer:Customer;items:Array<OrderLine&{unit?:string}>};
export type Page<T>={data:T[];total:number;page:number;limit:number};
