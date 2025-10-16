import dotenv from "dotenv";
import connectDB from './src/config/db.js';
import app from './server.js';

dotenv.config();

async function main(){                              
  const port = process.env.PORT || 5000;

  try {
    await connectDB();

    app.listen(port, '0.0.0.0', ()=>{
        console.log(`Server is running on port ${port}`)
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

main();
