// Forward HTTPS CONNECT to the user's loopback proxy only for research services.
// Bind exclusively to the virtual WSL adapter. TLS remains end to end.
const http=require('node:http')
const net=require('node:net')
const adapters=Object.entries(require('node:os').networkInterfaces())
const adapter=adapters.find(([name])=>name.startsWith('vEthernet (WSL'))?.[1].find(a=>a.family==='IPv4')
if(!adapter) throw Error('Start Docker and WSL first')
const hosts=new Set(['api.telegram.org','api.crossref.org','api.openalex.org','doaj.org',
  'api.semanticscholar.org','www.ebi.ac.uk','api.ies.ed.gov','ieeexploreapi.ieee.org','api.elsevier.com'])
const upstream=Number(process.argv[2]||10808)
const server=http.createServer((req,res)=>{res.writeHead(403);res.end()})
server.on('connect',(req,client,head)=>{
  const [host,port,...extra]=req.url.split(':')
  if(!hosts.has(host)||port!=='443'||extra.length) return client.end('HTTP/1.1 403 Forbidden\r\n\r\n')
  const remote=net.connect(upstream,'127.0.0.1')
  const close=()=>{remote.destroy();client.destroy()}
  for(const sock of [remote,client]) {
    sock.setTimeout(180000,close)
    sock.on('error',close)
    sock.on('close',close)
  }
  remote.on('connect',()=>{
    remote.write('CONNECT '+req.url+' HTTP/1.1\r\nHost: '+req.url+'\r\n\r\n')
    if(head.length) remote.write(head)
    client.pipe(remote).pipe(client)
  })
})
server.listen(19108,adapter.address)
