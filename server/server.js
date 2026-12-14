require('dotenv').config();
const app = require('./app');
const connectDB = require('./config/db');
const { startPaperAlertsCron } = require('./jobs/paperAlerts');

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  startPaperAlertsCron();
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
});
