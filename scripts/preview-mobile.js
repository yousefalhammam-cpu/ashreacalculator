'use strict';
const { createAirCalcServer } = require('../local-static-server');
createAirCalcServer({port:5512}).listen(5512,'127.0.0.1',()=>console.log('Mobile workspace preview: http://127.0.0.1:5512/app/index.html'));
