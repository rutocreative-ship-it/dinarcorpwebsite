import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '10mb' }));

  // Initialize Gemini AI client server-side
  let aiClient: GoogleGenAI | null = null;
  function getGeminiClient(): GoogleGenAI {
    if (!aiClient) {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error("GEMINI_API_KEY environment variable missing");
      }
      aiClient = new GoogleGenAI({
        apiKey: apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });
    }
    return aiClient;
  }

  // API Endpoint: Health Check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // API Endpoint: AI Contractor Assistant Consultation
  app.post("/api/chat", async (req, res) => {
    try {
      const { message, history } = req.body;

      if (!message || typeof message !== 'string') {
        return res.status(400).json({ error: 'Pesan tidak boleh kosong.' });
      }

      const ai = getGeminiClient();

      const systemInstruction = `Anda adalah "DinarBot", Konsultan Ahli Bangunan & Asisten Kontraktor Senior dari Dinar Studio.
Tugas Anda adalah memberikan saran profesional, ramah, dan solutif kepada calon klien di Indonesia seputar:
1. Perhitungan perkiraan biaya bangun & renovasi rumah (RAB).
2. Pemilihan bahan bangunan terbaik (misal: bata merah vs hebel, granit vs keramik, atap baja ringan vs kayu).
3. Tahapan konstruksi, IMB/PBG, dan tip pencegahan kebocoran serta retak struktur.
4. Estimasi waktu pengerjaan dan penjelasan garansi pemeliharaan 1 tahun.

Gunakan Bahasa Indonesia yang sopan, profesional, dan mudah dipahami. Selalu sertakan penawaran ramah untuk konsultasi gratis atau survei lokasi langsung dengan tim engineer Dinar Studio (telepon/WA: +62 812-3456-7890).`;

      // Format conversation prompt
      const prompt = `Riwayat percakapan sebelumnya: ${JSON.stringify(history || [])}\n\nPesan Pengguna: ${message}`;

      const response = await ai.models.generateContent({
        model: "gemini-3.6-flash",
        contents: prompt,
        config: {
          systemInstruction: systemInstruction,
          temperature: 0.7,
        },
      });

      const replyText = response.text || "Maaf, terjadi kendala saat memproses jawaban. Silakan hubungi tim kami via WhatsApp di +62 812-3456-7890.";

      return res.json({ reply: replyText });
    } catch (error: any) {
      console.error("Error in /api/chat:", error);
      return res.status(500).json({
        error: "Gagal menghubungkan ke Asisten Konsultasi AI.",
        details: error.message
      });
    }
  });

  // API Endpoint: AI Smart RAB Analysis (Fitur analisis spesifikasi kustom)
  app.post("/api/analyze-rab", async (req, res) => {
    try {
      const { buildingArea, floors, budget, notes } = req.body;
      const ai = getGeminiClient();

      const prompt = `Berikan rekomendasi perencanaan teknis dan optimasi anggaran biaya (RAB) untuk proyek konstruksi rumah dengan data berikut:
- Luas Bangunan: ${buildingArea} m²
- Jumlah Lantai: ${floors} Lantai
- Target Anggaran: Rp ${budget ? Number(budget).toLocaleString('id-ID') : 'Belum ditentukan'}
- Catatan Tambahan Khusus: "${notes || 'Tidak ada'}"

Berikan analisa ringkas dan praktis berisi:
1. Estimasi kisaran total biaya yang realistis.
2. Rekomendasi paket spesifikasi material (misal: Pondasi, Dinding, Lantai, Atap).
3. 3 Saran penting untuk efisiensi biaya tanpa mengorbankan kualitas struktur.
4. Estimasi durasi pengerjaan.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.6-flash",
        contents: prompt,
        config: {
          systemInstruction: "Anda adalah Estimator RAB & Chief Structural Engineer Dinar Studio. Berikan analisa profesional dalam Bahasa Indonesia yang terstruktur rapi.",
          temperature: 0.6,
        },
      });

      return res.json({ analysis: response.text });
    } catch (error: any) {
      console.error("Error in /api/analyze-rab:", error);
      return res.status(500).json({ error: "Gagal membuat analisa RAB.", details: error.message });
    }
  });

  // API Endpoint: Contact Consultation Form Submission
  app.post("/api/consultation", (req, res) => {
    const { name, phone, email, projectType, location, budget, description } = req.body;
    console.log("New Consultation Request Received:", { name, phone, email, projectType, location, budget, description });

    // Return simulated success confirmation code & details
    const ticketId = `DINAR-${Math.floor(100000 + Math.random() * 900000)}`;
    res.json({
      success: true,
      ticketId,
      message: `Terima kasih Sdr/i ${name}! Permintaan konsultasi & jadwal survei Anda telah kami terima dengan nomor tiket #${ticketId}. Tim Engineer kami akan menghubungi via WhatsApp/Telp (${phone}) dalam waktu max 1x24 jam.`
    });
  });

  // Vite middleware setup
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server contractor app running on http://localhost:${PORT}`);
  });
}

startServer();
