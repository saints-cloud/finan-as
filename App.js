import React, { useState, useEffect, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithCustomToken, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, addDoc, onSnapshot, query, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { DollarSign, ArrowUpCircle, ArrowDownCircle, Banknote, Edit, Trash2, Filter } from 'lucide-react';

const firebaseConfig = JSON.parse(typeof __firebase_config !== 'undefined' ? __firebase_config : '{}');
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
const initialAuthToken = typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : null;

// Inicializa o Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

// Função auxiliar para formatar moeda
const formatCurrency = (value) => {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
};

// Define as categorias padrão
const defaultCategories = {
  Receita: ['Salário', 'Freelance', 'Investimento', 'Outros'],
  Despesa: ['Moradia', 'Alimentação', 'Transporte', 'Lazer', 'Saúde', 'Educação', 'Outros'],
  Parcela: ['Moradia', 'Alimentação', 'Transporte', 'Lazer', 'Saúde', 'Educação', 'Outros'],
};

// Componente para renderizar os gráficos
const FinancialCharts = ({ entries }) => {
  const expenseChartRef = useRef(null);
  const incomeChartRef = useRef(null);

  useEffect(() => {
    // Calcula os dados para os gráficos
    const expenseData = entries
      .filter(e => e.type === 'Despesa' || e.type === 'Parcela')
      .reduce((acc, entry) => {
        const category = entry.category || 'Outros';
        acc[category] = (acc[category] || 0) + entry.amount;
        return acc;
      }, {});

    const incomeData = entries
      .filter(e => e.type === 'Receita')
      .reduce((acc, entry) => {
        const category = entry.category || 'Outros';
        acc[category] = (acc[category] || 0) + entry.amount;
        return acc;
      }, {});

    // Renderiza o gráfico de pizza para despesas
    if (expenseChartRef.current) {
      drawPieChart(expenseChartRef.current, expenseData, 'Distribuição de Despesas');
    }
    
    // Renderiza o gráfico de barras para receitas
    if (incomeChartRef.current) {
      drawBarChart(incomeChartRef.current, incomeData, 'Total de Receitas por Categoria');
    }

  }, [entries]);

  const drawPieChart = (canvas, data, title) => {
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    const total = Object.values(data).reduce((sum, value) => sum + value, 0);
    if (total === 0) {
      ctx.font = '16px Arial';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#6b7280';
      ctx.fillText('Nenhum dado de despesa para exibir', width / 2, height / 2);
      return;
    }

    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(centerX, centerY) * 0.7;
    let currentAngle = 0;
    const colors = ['#f87171', '#fb923c', '#facc15', '#a3e635', '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899'];

    let i = 0;
    for (const category in data) {
      const value = data[category];
      const sliceAngle = (value / total) * 2 * Math.PI;

      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.arc(centerX, centerY, radius, currentAngle, currentAngle + sliceAngle);
      ctx.closePath();
      ctx.fill();

      // Desenha o texto da porcentagem
      const textAngle = currentAngle + sliceAngle / 2;
      const textX = centerX + radius * 0.7 * Math.cos(textAngle);
      const textY = centerY + radius * 0.7 * Math.sin(textAngle);
      ctx.fillStyle = 'white';
      ctx.font = '12px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(`${((value / total) * 100).toFixed(1)}%`, textX, textY);

      currentAngle += sliceAngle;
      i++;
    }

    // Desenha a legenda
    i = 0;
    const legendX = 20;
    const legendY = 20;
    for (const category in data) {
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(legendX, legendY + i * 20, 10, 10);
      ctx.fillStyle = 'white';
      ctx.font = '12px Arial';
      ctx.textAlign = 'left';
      ctx.fillText(`${category} (${formatCurrency(data[category])})`, legendX + 15, legendY + i * 20 + 8);
      i++;
    }
  };
  
  const drawBarChart = (canvas, data, title) => {
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);
    
    const categories = Object.keys(data);
    const values = Object.values(data);
    const maxValue = Math.max(...values, 0);

    if (maxValue === 0) {
      ctx.font = '16px Arial';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#6b7280';
      ctx.fillText('Nenhum dado de receita para exibir', width / 2, height / 2);
      return;
    }

    const padding = 20;
    const barWidth = 30;
    const barSpacing = 20;
    const colors = ['#f87171', '#fb923c', '#facc15', '#a3e635', '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899'];
    
    // Eixos
    ctx.strokeStyle = '#6b7280';
    ctx.beginPath();
    ctx.moveTo(padding, padding);
    ctx.lineTo(padding, height - padding);
    ctx.lineTo(width - padding, height - padding);
    ctx.stroke();

    // Título
    ctx.font = '16px Arial';
    ctx.fillStyle = 'white';
    ctx.textAlign = 'center';
    ctx.fillText(title, width / 2, padding / 2 + 5);

    // Barras
    values.forEach((value, index) => {
      const barHeight = (value / maxValue) * (height - 2 * padding - 20);
      const barX = padding + index * (barWidth + barSpacing) + barSpacing;
      const barY = height - padding - barHeight;

      ctx.fillStyle = colors[index % colors.length];
      ctx.fillRect(barX, barY, barWidth, barHeight);

      // Texto do valor
      ctx.fillStyle = 'white';
      ctx.textAlign = 'center';
      ctx.font = '12px Arial';
      ctx.fillText(formatCurrency(value), barX + barWidth / 2, barY - 5);
      
      // Legenda da categoria
      ctx.fillStyle = 'white';
      ctx.textAlign = 'center';
      ctx.font = '10px Arial';
      ctx.fillText(categories[index], barX + barWidth / 2, height - padding + 15);
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="bg-gray-800 p-6 rounded-xl shadow-lg border border-gray-700">
        <h3 className="text-xl font-semibold mb-4 text-center text-red-400">Distribuição de Despesas</h3>
        <canvas ref={expenseChartRef} width="400" height="300" className="w-full h-auto"></canvas>
      </div>
      <div className="bg-gray-800 p-6 rounded-xl shadow-lg border border-gray-700">
        <h3 className="text-xl font-semibold mb-4 text-center text-green-400">Receitas por Categoria</h3>
        <canvas ref={incomeChartRef} width="400" height="300" className="w-full h-auto"></canvas>
      </div>
    </div>
  );
};

const App = () => {
  const [userId, setUserId] = useState(null);
  const [entries, setEntries] = useState([]);
  const [formData, setFormData] = useState({
    type: 'Despesa',
    category: 'Moradia',
    description: '',
    amount: '',
    date: new Date().toISOString().slice(0, 10),
    installments: '',
  });
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  useEffect(() => {
    const authenticate = async () => {
      try {
        if (initialAuthToken) {
          await signInWithCustomToken(auth, initialAuthToken);
        } else {
          await signInAnonymously(auth);
        }
      } catch (error) {
        console.error("Erro na autenticação:", error);
      }
    };

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUserId(user.uid);
        // Uma vez autenticado, configura o listener do Firestore
        const q = query(collection(db, `artifacts/${appId}/users/${user.uid}/financialData`));
        const unsubscribeSnapshot = onSnapshot(q, (querySnapshot) => {
          const fetchedEntries = [];
          querySnapshot.forEach((doc) => {
            fetchedEntries.push({ id: doc.id, ...doc.data() });
          });
          setEntries(fetchedEntries);
          setLoading(false);
        }, (error) => {
          console.error("Erro ao buscar dados do Firestore:", error);
          setLoading(false);
        });

        // Limpa o listener de snapshot quando o componente é desmontado ou o estado de autenticação muda
        return () => unsubscribeSnapshot();
      } else {
        setUserId(null);
        setEntries([]);
        setLoading(false);
      }
    });

    authenticate();

    // Limpa o listener de autenticação
    return () => unsubscribe();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    // Se o tipo mudar, reinicia a categoria para a primeira opção do novo tipo
    if (name === 'type') {
      const newCategoryType = value === 'Receita' ? 'Receita' : 'Despesa';
      setFormData((prevData) => ({
        ...prevData,
        [name]: value,
        category: defaultCategories[newCategoryType][0],
      }));
    } else {
      setFormData((prevData) => ({
        ...prevData,
        [name]: value,
      }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.description || !formData.amount || !formData.category) {
      alert("Por favor, preencha a descrição, o valor e a categoria.");
      return;
    }
    if (!userId) {
      alert("Usuário não autenticado. Por favor, tente novamente.");
      return;
    }

    const entryData = {
      ...formData,
      amount: parseFloat(formData.amount),
      createdAt: new Date().toISOString(),
    };

    try {
      if (editingId) {
        // Atualiza o registro existente
        await updateDoc(doc(db, `artifacts/${appId}/users/${userId}/financialData`, editingId), entryData);
        setEditingId(null);
      } else {
        // Adiciona novo registro
        await addDoc(collection(db, `artifacts/${appId}/users/${userId}/financialData`), entryData);
      }
      // Reseta o formulário
      const initialType = formData.type;
      const initialCategory = defaultCategories[initialType === 'Receita' ? 'Receita' : 'Despesa'][0];
      setFormData({
        type: initialType,
        category: initialCategory,
        description: '',
        amount: '',
        date: new Date().toISOString().slice(0, 10),
        installments: '',
      });
    } catch (error) {
      console.error("Erro ao salvar dados:", error);
    }
  };

  const handleDelete = async (id) => {
    if (!userId) return;
    try {
      await deleteDoc(doc(db, `artifacts/${appId}/users/${userId}/financialData`, id));
    } catch (error) {
      console.error("Erro ao excluir dados:", error);
    }
  };

  const handleEdit = (entry) => {
    setEditingId(entry.id);
    setFormData({
      type: entry.type,
      category: entry.category,
      description: entry.description,
      amount: entry.amount,
      date: entry.date,
      installments: entry.installments,
    });
  };

  // Filtra as entradas com base no período de datas
  const filteredEntries = entries.filter(entry => {
    if (startDate && new Date(entry.date) < new Date(startDate)) {
      return false;
    }
    if (endDate && new Date(entry.date) > new Date(endDate)) {
      return false;
    }
    return true;
  });

  const calculateTotals = () => {
    const totalIncome = filteredEntries
      .filter((e) => e.type === 'Receita')
      .reduce((sum, e) => sum + e.amount, 0);

    const totalExpense = filteredEntries
      .filter((e) => e.type === 'Despesa' || e.type === 'Parcela')
      .reduce((sum, e) => sum + e.amount, 0);
    
    const balance = totalIncome - totalExpense;

    return { totalIncome, totalExpense, balance };
  };

  const { totalIncome, totalExpense, balance } = calculateTotals();

  const renderEntryList = (type) => {
    const filteredAndTypedEntries = filteredEntries.filter(entry => entry.type === type);
    if (filteredAndTypedEntries.length === 0) {
      return <p className="text-gray-500 italic">Nenhum registro de {type.toLowerCase()} encontrado no período selecionado.</p>;
    }
    return (
      <ul className="space-y-3">
        {filteredAndTypedEntries.map((entry) => (
          <li
            key={entry.id}
            className="flex items-center justify-between p-4 bg-white/5 rounded-lg shadow-md hover:bg-white/10 transition-colors"
          >
            <div className="flex-1">
              <p className="font-semibold text-lg">{entry.description}</p>
              <p className="text-sm text-gray-400">
                {formatCurrency(entry.amount)} | {entry.date}
                <span className="ml-2 text-white font-medium">({entry.category})</span>
                {entry.type === 'Parcela' && entry.installments && (
                  <span className="ml-2">({entry.installments} parcelas)</span>
                )}
              </p>
            </div>
            <div className="flex space-x-2">
              <button
                onClick={() => handleEdit(entry)}
                className="p-2 rounded-full bg-blue-500 hover:bg-blue-600 transition-colors"
                title="Editar"
              >
                <Edit size={16} />
              </button>
              <button
                onClick={() => handleDelete(entry.id)}
                className="p-2 rounded-full bg-red-500 hover:bg-red-600 transition-colors"
                title="Excluir"
              >
                <Trash2 size={16} />
              </button>
            </div>
          </li>
        ))}
      </ul>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-900 text-white">
        <p>Carregando dados...</p>
      </div>
    );
  }

  const categoryType = formData.type === 'Receita' ? 'Receita' : 'Despesa';

  return (
    <div className="min-h-screen bg-gray-900 text-white font-inter p-4 sm:p-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <header className="text-center">
          <h1 className="text-3xl sm:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-teal-400 to-blue-500">
            Controle Financeiro
          </h1>
          <p className="text-sm text-gray-400 mt-2">
            **ID do Usuário:** {userId}
          </p>
        </header>

        {/* Dashboard Summary */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-gray-800 p-6 rounded-xl shadow-lg border border-gray-700 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-gray-400">Receitas Totais</p>
              <p className="text-2xl font-bold text-green-400 mt-1">
                {formatCurrency(totalIncome)}
              </p>
            </div>
            <ArrowUpCircle className="text-green-400" size={40} />
          </div>
          <div className="bg-gray-800 p-6 rounded-xl shadow-lg border border-gray-700 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-gray-400">Despesas Totais</p>
              <p className="text-2xl font-bold text-red-400 mt-1">
                {formatCurrency(totalExpense)}
              </p>
            </div>
            <ArrowDownCircle className="text-red-400" size={40} />
          </div>
          <div className="bg-gray-800 p-6 rounded-xl shadow-lg border border-gray-700 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-gray-400">Saldo Atual</p>
              <p className={`text-2xl font-bold mt-1 ${balance >= 0 ? 'text-blue-400' : 'text-red-400'}`}>
                {formatCurrency(balance)}
              </p>
            </div>
            <Banknote className="text-blue-400" size={40} />
          </div>
        </section>

        {/* Form to add/edit entries */}
        <section className="bg-gray-800 p-6 rounded-xl shadow-lg border border-gray-700">
          <h2 className="text-2xl font-semibold mb-4 text-teal-400">
            {editingId ? 'Editar Registro' : 'Adicionar Novo Registro'}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label htmlFor="type" className="block text-sm font-medium text-gray-300">
                  Tipo
                </label>
                <select
                  id="type"
                  name="type"
                  value={formData.type}
                  onChange={handleChange}
                  className="mt-1 block w-full rounded-md bg-gray-700 border-gray-600 text-white p-2.5 shadow-sm focus:border-teal-500 focus:ring focus:ring-teal-500 focus:ring-opacity-50"
                >
                  <option value="Receita">Receita</option>
                  <option value="Despesa">Despesa</option>
                  <option value="Parcela">Parcela</option>
                </select>
              </div>
              <div>
                <label htmlFor="category" className="block text-sm font-medium text-gray-300">
                  Categoria
                </label>
                <select
                  id="category"
                  name="category"
                  value={formData.category}
                  onChange={handleChange}
                  className="mt-1 block w-full rounded-md bg-gray-700 border-gray-600 text-white p-2.5 shadow-sm focus:border-teal-500 focus:ring focus:ring-teal-500 focus:ring-opacity-50"
                >
                  {defaultCategories[categoryType].map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="description" className="block text-sm font-medium text-gray-300">
                  Descrição
                </label>
                <input
                  type="text"
                  id="description"
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  placeholder="Ex: Salário, Aluguel, Compra"
                  className="mt-1 block w-full rounded-md bg-gray-700 border-gray-600 text-white p-2.5 shadow-sm focus:border-teal-500 focus:ring focus:ring-teal-500 focus:ring-opacity-50"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label htmlFor="amount" className="block text-sm font-medium text-gray-300">
                  Valor (R$)
                </label>
                <input
                  type="number"
                  id="amount"
                  name="amount"
                  value={formData.amount}
                  onChange={handleChange}
                  placeholder="0.00"
                  step="0.01"
                  className="mt-1 block w-full rounded-md bg-gray-700 border-gray-600 text-white p-2.5 shadow-sm focus:border-teal-500 focus:ring focus:ring-teal-500 focus:ring-opacity-50"
                />
              </div>
              <div>
                <label htmlFor="date" className="block text-sm font-medium text-gray-300">
                  Data
                </label>
                <input
                  type="date"
                  id="date"
                  name="date"
                  value={formData.date}
                  onChange={handleChange}
                  className="mt-1 block w-full rounded-md bg-gray-700 border-gray-600 text-white p-2.5 shadow-sm focus:border-teal-500 focus:ring focus:ring-teal-500 focus:ring-opacity-50"
                />
              </div>
              {formData.type === 'Parcela' && (
                <div>
                  <label htmlFor="installments" className="block text-sm font-medium text-gray-300">
                    Número de Parcelas
                  </label>
                  <input
                    type="number"
                    id="installments"
                    name="installments"
                    value={formData.installments}
                    onChange={handleChange}
                    placeholder="1"
                    min="1"
                    className="mt-1 block w-full rounded-md bg-gray-700 border-gray-600 text-white p-2.5 shadow-sm focus:border-teal-500 focus:ring focus:ring-teal-500 focus:ring-opacity-50"
                  />
                </div>
              )}
            </div>
            <button
              type="submit"
              className="w-full bg-teal-500 text-white font-bold py-3 px-4 rounded-md hover:bg-teal-600 transition-colors shadow-lg"
            >
              {editingId ? 'Salvar Edição' : 'Adicionar Registro'}
            </button>
          </form>
        </section>

        {/* Filtro por Data */}
        <section className="bg-gray-800 p-6 rounded-xl shadow-lg border border-gray-700">
          <h2 className="text-2xl font-semibold mb-4 text-purple-400 flex items-center">
            <Filter size={24} className="mr-2" />
            Filtrar por Período
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="startDate" className="block text-sm font-medium text-gray-300">
                Data de Início
              </label>
              <input
                type="date"
                id="startDate"
                name="startDate"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1 block w-full rounded-md bg-gray-700 border-gray-600 text-white p-2.5 shadow-sm focus:border-purple-500 focus:ring focus:ring-purple-500 focus:ring-opacity-50"
              />
            </div>
            <div>
              <label htmlFor="endDate" className="block text-sm font-medium text-gray-300">
                Data Final
              </label>
              <input
                type="date"
                id="endDate"
                name="endDate"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="mt-1 block w-full rounded-md bg-gray-700 border-gray-600 text-white p-2.5 shadow-sm focus:border-purple-500 focus:ring focus:ring-purple-500 focus:ring-opacity-50"
              />
            </div>
          </div>
        </section>
        
        {/* Gráficos */}
        <section>
          <FinancialCharts entries={filteredEntries} />
        </section>

        {/* Financial Lists */}
        <section className="space-y-6">
          <div className="bg-gray-800 p-6 rounded-xl shadow-lg border border-gray-700">
            <h2 className="text-2xl font-semibold mb-4 text-green-400">
              Receitas
            </h2>
            {renderEntryList('Receita')}
          </div>
          <div className="bg-gray-800 p-6 rounded-xl shadow-lg border border-gray-700">
            <h2 className="text-2xl font-semibold mb-4 text-red-400">
              Despesas
            </h2>
            {renderEntryList('Despesa')}
          </div>
          <div className="bg-gray-800 p-6 rounded-xl shadow-lg border border-gray-700">
            <h2 className="text-2xl font-semibold mb-4 text-orange-400">
              Parcelas
            </h2>
            {renderEntryList('Parcela')}
          </div>
        </section>
      </div>
    </div>
  );
};

export default App;

