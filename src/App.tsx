function App() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-primary-700 to-primary-900 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full text-center">
        <div className="text-5xl mb-4">🕌</div>
        <h1 className="text-3xl font-bold text-primary-700 mb-3">
          منظومة مفقودي كربلاء
        </h1>
        <p className="text-gray-600 mb-6">
          مفرزة عمود 1129 (الإسكندرية)
        </p>
        
        <div className="bg-green-50 border-2 border-green-500 rounded-lg p-4 mb-4">
          <p className="text-green-700 font-bold">
            ✅ Tailwind يعمل بنجاح!
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 text-sm">
          <div className="bg-gold-100 text-gold-800 p-2 rounded">
            ذهبي
          </div>
          <div className="bg-primary-100 text-primary-800 p-2 rounded">
            أخضر
          </div>
          <div className="bg-danger-500 text-white p-2 rounded">
            أحمر
          </div>
        </div>
      </div>
    </div>
  )
}

export default App