export type Artifact = {name:string;url:string;kind:"frame"|"transcript"|"report"|"grid"|"audio"|"other"};
export type Result = {id:string;engine:string;label:string;directory:string;artifacts:Artifact[];exportDirectory?:string};
export type Inventory = {profiles:Record<"crv"|"cvv",{model:string;server?:string;whisper_model?:string;output_dir?:string}>,models:string[]};
