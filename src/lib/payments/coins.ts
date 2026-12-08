export const COINS = [
  { name:'USDT', icon:'₮', color:'#279b7b', networks:[['BEP20','usdtbsc'],['Solana','usdtsol'],['TRC20','usdttrc20'],['ERC20','usdterc20'],['Arbitrum','usdtarb'],['TON','usdtton']] },
  { name:'USDC', icon:'$', color:'#3777cc', networks:[['BEP20','usdcbsc'],['Solana','usdcsol'],['ERC20','usdc'],['Arbitrum','usdcarb'],['Base','usdcbase']] },
  { name:'SOL', icon:'≋', color:'#904af4', networks:[['Solana','sol']] },
  { name:'BTC', icon:'₿', color:'#f49320', networks:[['Bitcoin','btc']] },
  { name:'ETH', icon:'♦', color:'#647df4', networks:[['Ethereum','eth']] },
  { name:'TON', icon:'◇', color:'#009ce1', networks:[['TON','ton']] },
  { name:'LTC', icon:'Ł', color:'#3b6ab0', networks:[['Litecoin','ltc']] },
  { name:'Other', icon:'+', color:'#697581', networks:[] },
] as const;

export const DEFAULT_PAY_CURRENCY = COINS[0].networks[0][1];
export function findPayCurrency(code: string) {
  for (const coin of COINS) for (const [network, id] of coin.networks) if (code === id) return {coin:coin.name,network,code:id};
  return null;
}
