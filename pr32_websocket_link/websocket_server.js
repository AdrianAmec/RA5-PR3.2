const WebSocket = require('ws');
const { MongoClient } = require('mongodb');
const winston = require('winston');
const fs = require('fs');

// 1. Configuració de Winston (Logs a consola i fitxer)
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({ filename: 'server.log' })
  ],
});

// 2. Configuració de MongoDB
const url = 'mongodb://root:password@localhost:27017/';
const dbName = 'gameDB';
let db, collection;

// 3. Variables de control de partida
let gameData = {
  active: false,
  startTime: null,
  startPos: null,
  lastPos: null,
  timeout: null,
  sessionId: null
};

async function startServer() {
  const client = await MongoClient.connect(url);
  db = client.db(dbName);
  collection = db.collection('player_movements');
  logger.info('Connectat a MongoDB');

  const wss = new WebSocket.Server({ port: 8080 });
  logger.info('Servidor WebSocket escoltant al port 8080');

  wss.on('connection', (ws) => {
    logger.info('Nou client connectat');

    ws.on('message', async (message) => {
      const data = JSON.parse(message);
      
      // Si no hi ha partida activa, la iniciem
      if (!gameData.active) {
        gameData.active = true;
        gameData.sessionId = `session_${Date.now()}`;
        gameData.startPos = { x: data.x, y: data.y };
        gameData.startTime = Date.now();
        logger.info(`Partida iniciada: ${gameData.sessionId}`);
      }

      // Reiniciar el temporitzador d'inactivitat (10 segons)
      clearTimeout(gameData.timeout);
      gameData.timeout = setTimeout(() => finishGame(ws), 10000);

      // Guardar moviment a MongoDB
      gameData.lastPos = { x: data.x, y: data.y };
      const document = {
        sessionId: gameData.sessionId,
        playerId: data.playerId,
        x: data.x,
        y: data.y,
        timestamp: new Date()
      };

      await collection.insertOne(document);
      logger.info(`Moviment guardat: x=${data.x}, y=${data.y}`);
    });
  });
}

function finishGame(ws) {
  if (!gameData.active) return;

  const dx = gameData.lastPos.x - gameData.startPos.x;
  const dy = gameData.lastPos.y - gameData.startPos.y;
  const distance = Math.sqrt(dx * dx + dy * dy).toFixed(2);

  const summary = `Partida finalitzada. Distància total en línia recta: ${distance} unitats.`;
  logger.info(summary);
  
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: 'SUMMARY', message: summary }));
  }

  // Reset de la partida
  gameData.active = false;
}

startServer().catch(err => logger.error(`Error inicialitzant el servidor: ${err}`));