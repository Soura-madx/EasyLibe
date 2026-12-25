import { useState } from 'react';

const WHATSAPP_NUMBER = '919893971927'; // <-- apna 10-digit number '91' ke saath check kar lena

export default function PublicEnquiry() {
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    libraryName: '',
    city: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    // 1. Backend MySQL mein save karne ki koshish (fail ho to bhi WhatsApp khul jayega)
    try {
      await fetch('/api/enquiries/public', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
    } catch (err) {
      console.error('Public enquiry save failed:', err);
    }

    // 2. Pre-filled message ke saath seedha WhatsApp open karo
    const message =
      `Hi! Mujhe ReadFlix Pro ka demo / enquiry chahiye.\n` +
      `Name: ${formData.name}\n` +
      `Phone: ${formData.phone}\n` +
      `Library: ${formData.libraryName || '-'}\n` +
      `City: ${formData.city || '-'}`;

    const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
    window.location.href = waUrl;
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-8">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold text-slate-900">ReadFlix Pro</h1>
          <p className="text-sm text-slate-500 mt-1">
            Library, Hostel &amp; Coaching Management — Book a Free Demo
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Full Name *
            </label>
            <input
              type="text"
              name="name"
              required
              value={formData.name}
              onChange={handleChange}
              placeholder="e.g. Rahul Sharma"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              WhatsApp / Phone Number *
            </label>
            <input
              type="tel"
              name="phone"
              required
              value={formData.phone}
              onChange={handleChange}
              placeholder="10-digit mobile number"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Library / Business Name
            </label>
            <input
              type="text"
              name="libraryName"
              value={formData.libraryName}
              onChange={handleChange}
              placeholder="Optional"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              City
            </label>
            <input
              type="text"
              name="city"
              value={formData.city}
              onChange={handleChange}
              placeholder="e.g. Indore"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-slate-900 hover:bg-slate-800 text-white font-medium py-2.5 rounded-lg text-sm transition disabled:opacity-60"
          >
            {submitting ? 'Opening WhatsApp...' : 'Continue to WhatsApp →'}
          </button>
        </form>
      </div>
    </div>
  );
}