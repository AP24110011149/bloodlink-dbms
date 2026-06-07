# BloodLink 🩸

BloodLink is a secure, state-of-the-art full-stack Blood Donation Management System. It features roles for **Donors**, **Patients**, **Hospitals (Staff)**, and **Admins** with dynamic dashboards, automated notifications via EmailJS, Google Authentication, and a Supabase cloud database.

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js** (v16 or higher recommended)
- **Supabase Account** (for cloud database)
- **EmailJS Account** (for email alerts/notifications)
- **Google Cloud Console Account** (for Google Auth OAuth2)
- **reCAPTCHA v2 Account** (for onboarding security verification)

---

### 2. Local Installation & Configuration

1. **Clone the repository:**
   ```bash
   git clone <your-repository-url>
   cd Blood
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Set up Environment Variables:**
   - Copy the `.env.example` file to create a `.env` file:
     ```bash
     cp .env.example .env
     ```
   - Open `.env` and fill in your custom API credentials, secrets, and URLs:
     - **Supabase**: URL and Key for database storage.
     - **EmailJS**: Service, Template, and API keys for automated alerts.
     - **Google Auth**: Client ID and Client Secret for OAuth.
     - **reCAPTCHA**: Secret keys for verification.

4. **Initialize/Seed the Database (Optional):**
   ```bash
   npm run seed
   ```

5. **Start the local development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3001](http://localhost:3001) in your browser.

---

## 🐙 How to Push to GitHub

To store your code securely and prepare it for modern host integrations (like Vercel or Firebase), initialize and push it to GitHub:

1. **Ensure your Git repository is initialized:**
   ```bash
   git init
   ```
2. **Add and commit your files:**
   *(The `.gitignore` has been pre-configured to keep your API keys in `.env`, temporary IDE folders like `.planning`, and build caches out of the repository).*
   ```bash
   git add .
   git commit -m "Initial release of BloodLink System"
   ```
3. **Link your local repository to a remote GitHub repository:**
   - Go to [GitHub](https://github.com/) and create a new repository (e.g., `BloodLink`).
   - Run the following commands (replace the URL with your repository URL):
     ```bash
     git branch -M main
     git remote add origin https://github.com/<your-username>/<your-repo-name>.git
     git push -u origin main
     ```

---

## 🌐 Deploying the Project

Since GitHub Pages only hosts static files and **cannot** run Node.js/Express backend APIs, you must deploy BloodLink using a cloud host that runs servers or Serverless Functions.

### Option A: Vercel (Recommended & Pre-configured)
The project includes a `vercel.json` file designed to run the Express API as a Vercel Serverless Function while hosting static assets.

1. Create a free account at [Vercel](https://vercel.com/).
2. Select **"Add New"** > **"Project"** and connect your GitHub repository.
3. In the project settings, configure the **Environment Variables** matching those in `.env.example`.
4. Click **Deploy**. Vercel will build the project and provide a public URL.

### Option B: Firebase Hosting & Cloud Functions
The project is also equipped with configuration for Firebase Cloud Functions (`functions/` and `firebase.json`).

1. Install Firebase CLI: `npm install -g firebase-tools`
2. Authenticate: `firebase login`
3. Associate your project: `firebase use --add`
4. Set function environment configuration for your variables.
5. Deploy: `firebase deploy`

---

## 🔒 Security Best Practices
- **Never** commit the `.env` file containing your Supabase, Google, or EmailJS keys.
- If you deploy to public platforms (like Vercel), secure your environment variables in the host's dashboard.
- The project includes built-in **OWASP Top 10 hardening** (such as Parameter Pollution protection, Content-Security-Policy headers, rate-limiting, and XSS mitigations).
