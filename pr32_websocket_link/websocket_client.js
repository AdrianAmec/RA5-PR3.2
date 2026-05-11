const WebSocket = require('ws');
const readline = require('readline');

const ws = new WebSocket('ws://localhost:8080');
const playerId = "player_pro_01";
let posX = 0;
let posY = 0;

// Configurar captura de tecles a la terminal
readline.emitKeypressEvents(process.stdin);
process.stdin.setRawMode(true);

ws.on('open', () => {
  console.log('Connectat al servidor. Utilitza les fletxes per moure el jugador.');
  console.log('Si t\'atures 10 segons, la partida finalitzarà.');
});

ws.on('message', (data) => {
  const response = JSON.parse(data);
  if (response.type === 'SUMMARY') {
    console.log('\n--- SERVER LOG ---');
    console.log(response.message);
    process.exit(); // Tanquem el client en acabar la partida
  }
});

process.stdin.on('keypress', (str, key) => {
  if (key.ctrl && key.name === 'c') process.exit();

  let moved = false;
  switch (key.name) {
    case 'up':    
      posY++; 
      moved = true; 
      break;
    case 'down':  
      posY--; 
      moved = true; 
      break;
    case 'left':  
      posX--; 
      moved = true; 
      break;
    case 'right': 
      posX++; 
      moved = true; 
      break;
  }

  if (moved) {
    const data = {
      playerId,
      x: posX,
      y: posY,
      timestamp: Date.now()
    };
    ws.send(JSON.stringify(data));
    console.log(`Posició enviada: [${posX}, ${posY}]`);
  }
});