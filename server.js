const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

// Historial por sala (máx. 50 mensajes)
const chatHistory = {};

app.use(express.static(path.join(__dirname, 'public')));

io.on('connection', function(socket) {
  console.log('Usuario conectado: ' + socket.id);

  socket.on('join room', function(data) {
    var username = data.username;
    var room = data.room;
    socket.username = username;
    socket.room = room;
    socket.join(room);

    // Inicializar historial si no existe
    if (!chatHistory[room]) {
      chatHistory[room] = [];
    }

    // Enviar historial al usuario que se une
    socket.emit('chat history', chatHistory[room]);

    // Notificar entrada
    socket.emit('system message', {
      text: 'Bienvenido, ' + username + '! Estás en la sala "' + room + '".',
      type: 'welcome'
    });

    // Notificar a otros en la sala
    socket.to(room).emit('system message', {
      text: username + ' se ha unido a la sala.',
      type: 'join'
    });

    // Manejar mensajes
    socket.on('chat message', function(msg) {
      var timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      var messageObj = {
        username: username,
        text: msg,
        timestamp: timestamp
      };

      // Guardar en historial
      chatHistory[room].push(messageObj);
      if (chatHistory[room].length > 50) {
        chatHistory[room].shift(); // Elimina el más antiguo
      }

      // Enviar a todos en la sala
      io.to(room).emit('chat message', messageObj);
    });
  });

  // Manejar desconexión
  socket.on('disconnect', function() {
    if (socket.username && socket.room) {
      socket.to(socket.room).emit('system message', {
        text: socket.username + ' ha salido de la sala.',
        type: 'leave'
      });
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, function() {
  console.log('Servidor en http://localhost:' + PORT);
});