# 🌱 MandiMitra

### Empowering Farmers. Connecting Markets. Growing Together.

MandiMitra is a smart agricultural platform designed to help farmers make better decisions through market transparency, real-time mandi prices, location-based market discovery, and farmer communities.

Our goal is to bridge the gap between farmers and agricultural markets using technology.

---

## 🚀 Features

- **📊 Live Mandi Prices** – Explore agricultural commodity prices, including minimum, maximum, and modal prices.
- **📍 Nearby Mandis** – Discover nearby agricultural markets using an interactive map.
- **🌾 Crop Insights** – Explore crop-related market information and price trends.
- **👥 Farmer Communities** – Create and join groups to connect and collaborate with other farmers.
- **🛒 Marketplace** – Connect farmers and buyers through an agricultural marketplace.
- **👤 User Profiles** – Manage your profile and preferences.
- **🌐 Multilingual Support** – Access the platform in supported languages.

---

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| Next.js | Frontend framework |
| React | User interface |
| TypeScript | Type safety |
| Tailwind CSS | Styling |
| Supabase | Backend, database and authentication |
| OpenStreetMap | Map and location data |
| Government Mandi Data | Agricultural market prices |
| Vercel | Deployment |

---

## ⚙️ Getting Started

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

### 2. Navigate to the project

```bash
cd mandimitra
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure environment variables

Create a `.env.local` file in the root directory:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Add any other environment variables required by your application.

### 5. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🔐 Security

- Never commit `.env.local` or private API keys.
- Keep Supabase service-role keys server-side only.
- Configure appropriate Supabase Row Level Security policies.

---

## 🎯 Our Vision

We envision a future where every farmer has access to transparent market information, better selling opportunities, and a connected agricultural community.

**MandiMitra – Your trusted companion in agriculture.**

---

## 👨‍💻 Built For

Developed as a hackathon project with the vision of making agriculture smarter, more connected, and more accessible.

---

⭐ If you like our project, consider giving this repository a star!