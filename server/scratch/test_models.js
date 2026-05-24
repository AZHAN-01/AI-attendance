const { GoogleGenerativeAI } = require("@google/generative-ai");
const dotenv = require('dotenv');
dotenv.config();

async function listModels() {
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  try {
    // Note: The standard SDK doesn't have a direct listModels method 
    // accessible without the discovery service, but we can try common ones.
    
    const models = ['gemini-1.5-flash', 'gemini-1.5-pro', 'gemini-pro', 'gemini-pro-vision'];
    
    for (const modelName of models) {
      try {
        const model = genAI.getGenerativeModel({ model: modelName });
        // Try a tiny generation to see if it actually works
        await model.generateContent("test");
        console.log(`✅ Model ${modelName} is AVAILABLE and WORKING`);
      } catch (err) {
        console.log(`❌ Model ${modelName} failed: ${err.message}`);
      }
    }
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

listModels();
