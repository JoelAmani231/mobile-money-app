require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const createOperatorServer = require('../../shared/operatorServer');
createOperatorServer({ name: 'Djamo', code: 'DJAMO', prefix: '08', table: 'djamo_accounts', port: parseInt(process.env.DJAMO_PORT) || 5005 });
