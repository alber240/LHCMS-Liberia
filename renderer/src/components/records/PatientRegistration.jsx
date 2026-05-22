import React, { useState } from 'react';
import { v4 as uuidv4 } from 'uuid';

function PatientRegistration({ onPatientSaved }) {
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    date_of_birth: '',
    gender: '',
    phone: '',
    alternate_phone: '',
    address: '',
    emergency_contact: '',
    emergency_phone: ''
  });
  
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const generatePatientNumber = () => {
    const year = new Date().getFullYear();
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    return `PT-${year}-${random}`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const patientNumber = generatePatientNumber();
      
      const result = await window.api.db.query(`
        INSERT INTO patients (
          patient_number, first_name, last_name, date_of_birth, 
          gender, phone, alternate_phone, address, 
          emergency_contact, emergency_phone, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
      `, [
        patientNumber,
        formData.first_name,
        formData.last_name,
        formData.date_of_birth,
        formData.gender,
        formData.phone,
        formData.alternate_phone,
        formData.address,
        formData.emergency_contact,
        formData.emergency_phone
      ]);

      // Log audit
      await window.api.audit.log('PATIENT_REGISTERED', `Registered patient: ${formData.first_name} ${formData.last_name} (${patientNumber})`);
      
      setSuccess(`Patient registered successfully! Number: ${patientNumber}`);
      setFormData({
        first_name: '', last_name: '', date_of_birth: '', gender: '',
        phone: '', alternate_phone: '', address: '',
        emergency_contact: '', emergency_phone: ''
      });
      
      if (onPatientSaved) onPatientSaved();
      
    } catch (err) {
      console.error('Registration error:', err);
      setError('Failed to register patient. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h2 className="text-2xl font-bold mb-4 text-liberia-blue">🇱🇷 Register New Patient</h2>
      
      {success && (
        <div className="mb-4 p-3 bg-green-100 border border-green-400 text-green-700 rounded">
          ✅ {success}
        </div>
      )}
      
      {error && (
        <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
          ❌ {error}
        </div>
      )}
      
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-bold mb-1">First Name *</label>
            <input
              type="text"
              name="first_name"
              value={formData.first_name}
              onChange={handleChange}
              required
              className="w-full px-3 py-2 border rounded focus:outline-none focus:border-liberia-blue"
            />
          </div>
          
          <div>
            <label className="block text-sm font-bold mb-1">Last Name *</label>
            <input
              type="text"
              name="last_name"
              value={formData.last_name}
              onChange={handleChange}
              required
              className="w-full px-3 py-2 border rounded focus:outline-none focus:border-liberia-blue"
            />
          </div>
          
          <div>
            <label className="block text-sm font-bold mb-1">Date of Birth</label>
            <input
              type="date"
              name="date_of_birth"
              value={formData.date_of_birth}
              onChange={handleChange}
              className="w-full px-3 py-2 border rounded"
            />
          </div>
          
          <div>
            <label className="block text-sm font-bold mb-1">Gender</label>
            <select
              name="gender"
              value={formData.gender}
              onChange={handleChange}
              className="w-full px-3 py-2 border rounded"
            >
              <option value="">Select</option>
              <option value="M">Male</option>
              <option value="F">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-bold mb-1">Phone Number</label>
            <input
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              className="w-full px-3 py-2 border rounded"
              placeholder="0888-123-456"
            />
          </div>
          
          <div>
            <label className="block text-sm font-bold mb-1">Alternate Phone</label>
            <input
              type="tel"
              name="alternate_phone"
              value={formData.alternate_phone}
              onChange={handleChange}
              className="w-full px-3 py-2 border rounded"
            />
          </div>
          
          <div className="md:col-span-2">
            <label className="block text-sm font-bold mb-1">Address</label>
            <textarea
              name="address"
              value={formData.address}
              onChange={handleChange}
              rows="2"
              className="w-full px-3 py-2 border rounded"
              placeholder="City, Town, Community"
            />
          </div>
          
          <div>
            <label className="block text-sm font-bold mb-1">Emergency Contact Name</label>
            <input
              type="text"
              name="emergency_contact"
              value={formData.emergency_contact}
              onChange={handleChange}
              className="w-full px-3 py-2 border rounded"
            />
          </div>
          
          <div>
            <label className="block text-sm font-bold mb-1">Emergency Phone</label>
            <input
              type="tel"
              name="emergency_phone"
              value={formData.emergency_phone}
              onChange={handleChange}
              className="w-full px-3 py-2 border rounded"
            />
          </div>
        </div>
        
        <div className="flex gap-3 pt-4">
          <button
            type="submit"
            disabled={loading}
            className="bg-liberia-green text-white px-6 py-2 rounded font-semibold hover:bg-green-700 disabled:opacity-50"
          >
            {loading ? 'Registering...' : '✅ Register Patient'}
          </button>
          
          <button
            type="button"
            onClick={() => setFormData({
              first_name: '', last_name: '', date_of_birth: '', gender: '',
              phone: '', alternate_phone: '', address: '',
              emergency_contact: '', emergency_phone: ''
            })}
            className="bg-gray-500 text-white px-6 py-2 rounded font-semibold hover:bg-gray-600"
          >
            Clear Form
          </button>
        </div>
      </form>
      
      <div className="mt-4 text-sm text-gray-500">
        <p>💡 Tip: Patient number will be auto-generated as PT-YYYY-XXXX</p>
      </div>
    </div>
  );
}

export default PatientRegistration;