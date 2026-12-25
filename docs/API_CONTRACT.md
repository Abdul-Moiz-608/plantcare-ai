# PlantCare AI — Shared Build Contract

Fresh build (audit: no existing PlantCare repo/code). Preserve requested routes and stack. Never fake predictions, dashboard data, chatbot answers, chemical dosages, or accuracy claims. Model-card accuracy may only be attributed to the model card.

## Layout / ownership
- `client/` React+Vite. `server/` Express CommonJS. `ai-service/` FastAPI. Root: docs/config/`api/index.js`/`vercel.json`.
- Server app export: `server/app.js` (`module.exports = app`, no listen, no DB connect on require beyond lazy init middleware). `server/server.js` listens locally. Root `api/index.js`: `module.exports = require('../server/app')`.
- Client API base: `import.meta.env.VITE_API_URL || '/api'`; Vite dev proxy `/api -> http://localhost:5000`. Server default PORT 5000.

## Response envelope
- Success: `{ "success": true, "data": <payload>, "meta": {...pagination} }` (meta only when paginated).
- Error: `{ "success": false, "error": { "code": "STRING_CODE", "message": "human readable", "details": [...] } }`.
- Pagination query: `page,limit,search,sort,order` + resource filters. Meta: `{page,limit,total,totalPages}`.

## Auth / CSRF
- Session cookie `plantcare.sid` httpOnly; Postgres store via connect-pg-simple (table `session`).
- `GET /api/auth/csrf` -> data `{csrfToken}` and sets non-httpOnly `csrfToken` cookie. Client fetches it on load and before mutations if missing, sends header `X-CSRF-Token` on every non-GET request. Server double-submit checks all non-GET `/api` requests except none (register/login included; client must fetch CSRF first).
- `POST /api/auth/register {name,email,password}` (always role `farmer`), `POST /api/auth/login {email,password}`, `POST /api/auth/logout`, `GET /api/auth/me`, `PUT /api/auth/profile {name,email}`, `POST /api/auth/change-password {currentPassword,newPassword}`.
- User: `{id,name,email,role:'farmer'|'admin',createdAt,updatedAt}`. Never return passwordHash.

## Resources
- Crop: `{id,name,scientificName,description,image,diseaseCount?,createdAt,updatedAt}`. CRUD `/api/crops[/:id]`; writes admin-only.
- Disease: `{id,cropId,crop:{id,name,scientificName},name,modelLabel,scientificName,description,causes,severity:'low'|'moderate'|'high'|'none',isHealthy,symptoms:[{id,diseaseId,symptom,description}],treatments:[{id,diseaseId,treatmentType,description,applicationInstructions,safetyWarnings,sourceUrl,verificationStatus}],createdAt,updatedAt}`. CRUD `/api/diseases[/:id]`; writes admin-only; filters `cropId,severity,isHealthy,search`.
- Detection: `{id,userId,diseaseId,crop:{id,name}|null,disease:<Disease|null>,imageUrl:'/api/detections/:id/image',confidence:0..1,status:'completed'|'uncertain',isHealthy:boolean|null,aiModel,provider,inferenceTimeMs,threshold,warning:string|null,topPredictions:[{rank,label,crop,diseaseName,confidence,diseaseId}],createdAt,updatedAt}`.
  - `POST /api/detections` multipart field `image` (auth). `GET /api/detections` own (admin: all), filters `status,search`. `GET/DELETE /api/detections/:id` owner/admin. `GET /api/detections/:id/image` owner/admin streamed image.
  - Low confidence (< CONFIDENCE_THRESHOLD, default 0.60): status `uncertain`, warning set, disease still linked as best match but UI must not present as confirmed.
  - No AI configured: HTTP 503 code `AI_NOT_CONFIGURED`, nothing persisted as a prediction.
- Report: `{id,userId,cropId,crop,description,imageUrl:'/api/reports/:id/image'|null,status:'open'|'reviewing'|'resolved'|'closed',createdAt,updatedAt}`. `POST /api/reports` multipart `description,cropId?,image?`; GET list own (admin all); GET/PUT/DELETE `/:id` owner/admin (status change admin or owner close); `GET /api/reports/:id/image` owner/admin.
- Chat: session `{id,userId,title,detectionId,createdAt,updatedAt}`; message `{id,sessionId,role:'user'|'assistant',message,sourceType:'database'|'llm'|'none'|'system',createdAt}`.
  - `POST /api/chat/sessions {title?,detectionId?}`, `GET /api/chat/sessions`, `GET /api/chat/sessions/:id/messages`, `POST /api/chat/sessions/:id/messages {message}` -> data `{session,userMessage,assistantMessage}`. `DELETE /api/chat/sessions/:id` extra allowed.
- Feedback: `{id,userId,detectionId,rating:1..5,comment,createdAt}`. `POST /api/feedback`, `GET /api/feedback` (own; admin all).
- Dashboard (auth, scoped to user; admin sees own unless `?scope=all`): `GET /api/dashboard/stats` -> `{totalDetections,healthyPlants,diseasedPlants,uncertainDetections,totalReports,totalCrops,totalDiseases,averageConfidence}`; `GET /api/dashboard/recent-detections?limit=5` -> Detection[] lite; `GET /api/dashboard/disease-distribution` -> `[{diseaseId,name,crop,count,percentage}]`.
- Admin: `GET /api/admin/users`, `PATCH /api/admin/users/:id {name?,role?}`, `DELETE /api/admin/users/:id` (not self), `GET /api/admin/stats` -> counts. All admin-only.
- Health: `GET /api/health` (public) -> `{status:'ok'|'degraded',timestamp,database:{connected:boolean},ai:{configured,provider:'ai-service'|'huggingface'|null,model,reachable:boolean|null},chatbot:{configured,provider}}`. No secrets.

## AI providers (Express, in order)
1. `AI_SERVICE_URL` -> POST `${AI_SERVICE_URL}/predict` multipart `file`. Response: `{success,crop,predictedDisease,isHealthy,confidence,topPredictions:[{label,crop,diseaseName,confidence}],model,inferenceTimeMs,threshold?,uncertain?}`.
2. Else `HF_TOKEN` -> POST `https://router.huggingface.co/hf-inference/models/${HF_MODEL_ID}` raw image bytes, `Authorization: Bearer`, Content-Type = image mime. Parse `[{label,score}]` (or nested `[[...]]`) into top-3. Note: a model is only callable if hf-inference serves it; surface upstream errors honestly (502 `AI_PROVIDER_ERROR`).
3. Else 503 `AI_NOT_CONFIGURED`. Never fabricate.
- Default model `mesabo/agri-plant-disease-resnet50` (ResNet50, 38 PlantVillage classes, Apache-2.0 per model card; card claims 95%+ on PlantVillage test set — not independently validated). `HF_MODEL_ID`/`MODEL_ID` configurable.
- Label parsing must be robust: `Tomato___Early_blight`, `Corn_(maize)___Common_rust_`, `Pepper,_bell___Bacterial_spot`, spaced variants. Normalize (lowercase, strip punctuation/underscores) and match against seeded `Disease.modelLabel` normalized, with aliases maize=corn, bell pepper=pepper bell, cherry including sour=cherry, haunglongbing=huanglongbing/citrus greening.

## Canonical 38 PlantVillage modelLabels (seed exactly these)
Apple___Apple_scab, Apple___Black_rot, Apple___Cedar_apple_rust, Apple___healthy, Blueberry___healthy, Cherry_(including_sour)___Powdery_mildew, Cherry_(including_sour)___healthy, Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot, Corn_(maize)___Common_rust_, Corn_(maize)___Northern_Leaf_Blight, Corn_(maize)___healthy, Grape___Black_rot, Grape___Esca_(Black_Measles), Grape___Leaf_blight_(Isariopsis_Leaf_Spot), Grape___healthy, Orange___Haunglongbing_(Citrus_greening), Peach___Bacterial_spot, Peach___healthy, Pepper,_bell___Bacterial_spot, Pepper,_bell___healthy, Potato___Early_blight, Potato___Late_blight, Potato___healthy, Raspberry___healthy, Soybean___healthy, Squash___Powdery_mildew, Strawberry___Leaf_scorch, Strawberry___healthy, Tomato___Bacterial_spot, Tomato___Early_blight, Tomato___Late_blight, Tomato___Leaf_Mold, Tomato___Septoria_leaf_spot, Tomato___Spider_mites Two-spotted_spider_mite, Tomato___Target_Spot, Tomato___Tomato_Yellow_Leaf_Curl_Virus, Tomato___Tomato_mosaic_virus, Tomato___healthy.
Crops (14): Apple, Blueberry, Cherry, Corn (Maize), Grape, Orange, Peach, Bell Pepper, Potato, Raspberry, Soybean, Squash, Strawberry, Tomato.

## Env vars
Server: `PORT,NODE_ENV,DATABASE_URL,DB_HOST,DB_PORT,DB_NAME(=plant_disease_db),DB_USER,DB_PASSWORD,DATABASE_SSL,SESSION_SECRET,CLIENT_URL,AI_SERVICE_URL,HF_TOKEN,HF_MODEL_ID,CONFIDENCE_THRESHOLD,UPLOAD_DIR,MAX_FILE_SIZE,IMAGE_STORAGE(auto|local|db),AUTO_MIGRATE,SEED_ON_START,LLM_PROVIDER,GROQ_API_KEY,GEMINI_API_KEY,LLM_MODEL,ADMIN_EMAIL,ADMIN_PASSWORD,ADMIN_NAME`.
Client: `VITE_API_URL`. AI service: `MODEL_ID,MODEL_PATH,CONFIDENCE_THRESHOLD,MAX_IMAGE_SIZE,HOST,PORT,HF_TOKEN(optional for gated models)`.

## Production notes
- Vercel: client static build + `api/index.js` Express function; hosted Postgres via DATABASE_URL; `AUTO_MIGRATE=true`+`SEED_ON_START=true` initialise fresh DB; image storage falls back to Postgres `stored_images` when `IMAGE_STORAGE=db` or `VERCEL=1` (imagePath `db:<id>`, else `local:<file>`).
- Chatbot: DB-first retrieval; else Groq/Gemini if key; else explicit no-verified-information reply with sourceType `none`. No invented pesticides/dosages; chemical advice = follow product label + local extension.
