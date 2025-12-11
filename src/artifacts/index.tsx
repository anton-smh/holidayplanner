import React, { useState, useEffect } from 'react';
import { Users, Utensils, Receipt, Calculator, Plus, Trash2, Edit2, Check, X, Save, User, Package } from 'lucide-react';

export default function VacationManager() {
  const [activeTab, setActiveTab] = useState('participants');
  const [participants, setParticipants] = useState([]);
  const [participantStays, setParticipantStays] = useState({});
  const [dates, setDates] = useState([]);
  const [presence, setPresence] = useState({});
  const [meals, setMeals] = useState([]);
  const [expenses, setExpenses] = useState([]);
  
  // Form states
  const [newParticipant, setNewParticipant] = useState('');
  const [editingMeal, setEditingMeal] = useState(null);
  const [editingParticipant, setEditingParticipant] = useState(null);
  const [editingExpense, setEditingExpense] = useState(null);

  useEffect(() => {
    const newPresence = { ...presence };
    let updated = false;

    participants.forEach(p => {
      const stay = participantStays[p];
      if (!stay || !stay.arrival || !stay.departure) return;

      dates.forEach(date => {
        mealTypes.forEach(({ id }) => {
          const key = `${p}-${date}-${id}`;
          
          if (key in presence) return;

          const isPresent = shouldAttendMeal(date, id, stay.arrival, stay.departure, stay.arrivalTime, stay.departureTime);
          if (isPresent) {
            newPresence[key] = true;
            updated = true;
          }
        });
      });
    });

    if (updated) {
      setPresence(newPresence);
    }
  }, [participantStays, dates, participants]);

  const shouldAttendMeal = (date, mealType, arrivalDate, departureDate, arrivalTime, departureTime) => {
    const dateObj = new Date(date);
    const arrival = new Date(arrivalDate);
    const departure = new Date(departureDate);

    if (dateObj < arrival || dateObj > departure) return false;

    if (dateObj.getTime() === arrival.getTime()) {
      const hour = parseInt(arrivalTime?.split(':')[0] || '12');
      if (mealType === 'breakfast') return hour < 10;
      if (mealType === 'lunch') return hour < 13;
      if (mealType === 'dinner') return hour < 19;
    }

    if (dateObj.getTime() === departure.getTime()) {
      const hour = parseInt(departureTime?.split(':')[0] || '18');
      if (mealType === 'breakfast') return hour > 9;
      if (mealType === 'lunch') return hour > 13;
      if (mealType === 'dinner') return hour > 19;
    }

    return true;
  };

  const calculateNights = (participant) => {
    const stay = participantStays[participant];
    if (!stay || !stay.arrival || !stay.departure) return 0;
    
    const arrival = new Date(stay.arrival);
    const departure = new Date(stay.departure);
    const nights = Math.ceil((departure - arrival) / (1000 * 60 * 60 * 24));
    
    const peopleCount = stay.peopleCount || 1;
    const childWeight = stay.childWeight || 1;
    const adults = stay.adults || peopleCount;
    const children = stay.children || 0;
    
    return nights * (adults + children * childWeight);
  };

  const calculateBalances = () => {
    const totals = {};
    const shares = {};
    
    participants.forEach(p => {
      totals[p] = 0;
      shares[p] = 0;
    });

    expenses.forEach(exp => {
      const amount = parseFloat(exp.amount) || 0;
      totals[exp.paidBy] += amount;

      let distribution = {};

      if (exp.splitType === 'by_nights') {
        const totalNights = participants.reduce((sum, p) => sum + calculateNights(p), 0);
        if (totalNights > 0) {
          participants.forEach(p => {
            const nights = calculateNights(p);
            distribution[p] = (nights / totalNights) * amount;
          });
        }
      } else if (exp.splitType === 'by_meal') {
        if (exp.mealDate && exp.mealType) {
          const attendees = participants.filter(p => presence[`${p}-${exp.mealDate}-${exp.mealType}`]);
          const totalUnits = attendees.reduce((sum, p) => {
            const stay = participantStays[p] || {};
            const peopleCount = stay.peopleCount || 1;
            const childWeight = stay.childWeight || 1;
            const adults = stay.adults || peopleCount;
            const children = stay.children || 0;
            return sum + (adults + children * childWeight);
          }, 0);
          
          if (totalUnits > 0) {
            attendees.forEach(p => {
              const stay = participantStays[p] || {};
              const peopleCount = stay.peopleCount || 1;
              const childWeight = stay.childWeight || 1;
              const adults = stay.adults || peopleCount;
              const children = stay.children || 0;
              const units = adults + children * childWeight;
              distribution[p] = (units / totalUnits) * amount;
            });
          }
        }
      } else if (exp.splitType === 'equal') {
        const totalUnits = participants.reduce((sum, p) => {
          const stay = participantStays[p] || {};
          const peopleCount = stay.peopleCount || 1;
          const childWeight = stay.childWeight || 1;
          const adults = stay.adults || peopleCount;
          const children = stay.children || 0;
          return sum + (adults + children * childWeight);
        }, 0);
        
        if (totalUnits > 0) {
          participants.forEach(p => {
            const stay = participantStays[p] || {};
            const peopleCount = stay.peopleCount || 1;
            const childWeight = stay.childWeight || 1;
            const adults = stay.adults || peopleCount;
            const children = stay.children || 0;
            const units = adults + children * childWeight;
            distribution[p] = (units / totalUnits) * amount;
          });
        }
      } else if (exp.splitType === 'custom' && exp.customSplit) {
        const totalParts = Object.values(exp.customSplit).reduce((sum, val) => sum + (parseFloat(val) || 0), 0);
        if (totalParts > 0) {
          Object.entries(exp.customSplit).forEach(([p, parts]) => {
            distribution[p] = (parseFloat(parts) / totalParts) * amount;
          });
        }
      }

      Object.entries(distribution).forEach(([p, amt]) => {
        shares[p] += amt;
      });
    });

    const balances = {};
    participants.forEach(p => {
      balances[p] = totals[p] - shares[p];
    });

    const settlements = [];
    const creditors = Object.entries(balances).filter(([_, v]) => v > 0.01).sort((a, b) => b[1] - a[1]);
    const debtors = Object.entries(balances).filter(([_, v]) => v < -0.01).sort((a, b) => a[1] - b[1]);

    let i = 0, j = 0;
    while (i < creditors.length && j < debtors.length) {
      const [creditor, credit] = creditors[i];
      const [debtor, debt] = debtors[j];
      const amount = Math.min(credit, -debt);
      
      settlements.push({ from: debtor, to: creditor, amount: amount.toFixed(2) });
      
      creditors[i][1] -= amount;
      debtors[j][1] += amount;
      
      if (creditors[i][1] < 0.01) i++;
      if (debtors[j][1] > -0.01) j++;
    }

    return { balances, settlements, shares, totals };
  };

  const addParticipant = () => {
    if (newParticipant.trim() && !participants.includes(newParticipant.trim())) {
      const name = newParticipant.trim();
      setParticipants([...participants, name]);
      setParticipantStays({
        ...participantStays,
        [name]: { 
          peopleCount: 1, 
          adults: 1, 
          children: 0, 
          childWeight: 0.5,
          brings: []
        }
      });
      setEditingParticipant(name);
      setNewParticipant('');
    }
  };

  const updateParticipantStay = (participant, field, value) => {
    const newStay = {
      ...participantStays[participant],
      [field]: value
    };

    if (field === 'departure' && newStay.arrival && value) {
      const start = new Date(newStay.arrival);
      const end = new Date(value);
      const daysDiff = Math.ceil((end - start) / (1000 * 60 * 60 * 24));
      
      if (daysDiff > 60) {
        alert('⚠️ Attention ! Le séjour dépasse 60 jours. Vérifiez les dates saisies.');
        return;
      }
      
      if (daysDiff < 0) {
        alert('⚠️ La date de départ doit être après la date d\'arrivée !');
        return;
      }
    }

    setParticipantStays(prev => ({
      ...prev,
      [participant]: newStay
    }));

    if (newStay.arrival && newStay.departure) {
      const start = new Date(newStay.arrival);
      const end = new Date(newStay.departure);
      const daysDiff = Math.ceil((end - start) / (1000 * 60 * 60 * 24));
      
      if (daysDiff >= 0 && daysDiff <= 60) {
        const allDates = new Set(dates);
        
        for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
          allDates.add(d.toISOString().split('T')[0]);
        }
        
        setDates([...allDates].sort());
      }
    }
  };

  const addBrings = (participant) => {
    const stay = participantStays[participant];
    const brings = stay.brings || [];
    setParticipantStays({
      ...participantStays,
      [participant]: {
        ...stay,
        brings: [...brings, { item: '', type: 'food' }]
      }
    });
  };

  const updateBrings = (participant, index, field, value) => {
    const stay = participantStays[participant];
    const brings = [...(stay.brings || [])];
    brings[index] = { ...brings[index], [field]: value };
    setParticipantStays({
      ...participantStays,
      [participant]: { ...stay, brings }
    });
  };

  const deleteBrings = (participant, index) => {
    const stay = participantStays[participant];
    const brings = (stay.brings || []).filter((_, i) => i !== index);
    setParticipantStays({
      ...participantStays,
      [participant]: { ...stay, brings }
    });
  };

  const getAllBrings = () => {
    const allItems = [];
    participants.forEach(p => {
      const stay = participantStays[p] || {};
      (stay.brings || []).forEach(item => {
        if (item.item) {
          allItems.push({ ...item, participant: p });
        }
      });
    });
    return allItems;
  };

  const togglePresence = (participant, date, mealType) => {
    const key = `${participant}-${date}-${mealType}`;
    setPresence(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const addMeal = (date, type) => {
    const existing = meals.find(m => m.date === date && m.type === type);
    if (!existing) {
      setMeals([...meals, { date, type, items: [] }]);
      setEditingMeal({ date, type });
    }
  };

  const addMealItem = (date, type, fromBrings = null) => {
    setMeals(meals.map(m => 
      m.date === date && m.type === type 
        ? { 
            ...m, 
            items: [...m.items, fromBrings || { item: '', responsible: '' }] 
          }
        : m
    ));
  };

  const updateMealItem = (date, type, index, field, value) => {
    setMeals(meals.map(m => {
      if (m.date === date && m.type === type) {
        const newItems = [...m.items];
        newItems[index] = { ...newItems[index], [field]: value };
        return { ...m, items: newItems };
      }
      return m;
    }));
  };

  const deleteMealItem = (date, type, index) => {
    setMeals(meals.map(m => {
      if (m.date === date && m.type === type) {
        return { ...m, items: m.items.filter((_, i) => i !== index) };
      }
      return m;
    }));
  };

  const deleteMeal = (date, type) => {
    setMeals(meals.filter(m => !(m.date === date && m.type === type)));
  };

  const addExpense = () => {
    const newExp = { 
      id: Date.now(), 
      description: '', 
      amount: 0, 
      paidBy: participants[0] || '',
      category: 'repas',
      splitType: 'equal',
      customSplit: {}
    };
    setExpenses([...expenses, newExp]);
    setEditingExpense(newExp.id);
  };

  const addExpenseFromBring = (bring) => {
    const newExp = { 
      id: Date.now(), 
      description: bring.item, 
      amount: 0, 
      paidBy: bring.participant,
      category: bring.type === 'food' || bring.type === 'drink' ? 'repas' : 'autre',
      splitType: 'equal',
      customSplit: {},
      fromBring: `${bring.participant}-${bring.item}`
    };
    setExpenses([...expenses, newExp]);
    setEditingExpense(newExp.id);
  };

  const getUnusedBrings = () => {
    const allBrings = getAllBrings();
    const usedBrings = new Set(
      expenses
        .filter(e => e.fromBring)
        .map(e => e.fromBring)
    );
    return allBrings.filter(b => !usedBrings.has(`${b.participant}-${b.item}`));
  };

  const updateExpense = (id, field, value) => {
    setExpenses(expenses.map(e => e.id === id ? { ...e, [field]: value } : e));
  };

  const deleteExpense = (id) => {
    setExpenses(expenses.filter(e => e.id !== id));
    if (editingExpense === id) setEditingExpense(null);
  };

  const mealTypes = [
    { id: 'breakfast', label: 'Petit-déj' },
    { id: 'lunch', label: 'Déjeuner' },
    { id: 'dinner', label: 'Dîner' }
  ];

  const categoryLabels = {
    repas: '🍽️ Repas',
    logement: '🏠 Logement',
    transport: '🚗 Transport',
    activité: '🎯 Activité',
    autre: '📦 Autre'
  };

  const splitTypeLabels = {
    by_nights: 'Par nuitées',
    by_meal: 'Par repas',
    equal: 'Équitable',
    custom: 'Personnalisé'
  };

  const bringsTypeLabels = {
    food: '🍖 Nourriture',
    drink: '🍷 Boisson',
    material: '🔧 Matériel',
    other: '📦 Autre'
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-4xl font-bold text-indigo-900 mb-8 text-center">
          🏖️ Gestionnaire de Séjour en Vacances
        </h1>

        <div className="flex flex-wrap gap-2 mb-6">
          {[
            { id: 'participants', label: 'Participants & Séjours', icon: Users },
            { id: 'presence', label: 'Présences', icon: Check },
            { id: 'meals', label: 'Repas', icon: Utensils },
            { id: 'expenses', label: 'Dépenses', icon: Receipt },
            { id: 'balance', label: 'Comptes', icon: Calculator }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition ${
                activeTab === tab.id
                  ? 'bg-indigo-600 text-white shadow-lg'
                  : 'bg-white text-indigo-600 hover:bg-indigo-50'
              }`}
            >
              <tab.icon size={20} />
              {tab.label}
            </button>
          ))}
        </div>

        <div className="bg-white rounded-xl shadow-xl p-6">
          {activeTab === 'participants' && (
            <div>
              <h2 className="text-2xl font-bold text-gray-800 mb-4">Participants, Séjours & Provisions</h2>
              
              <div className="flex gap-2 mb-6">
                <input
                  type="text"
                  value={newParticipant}
                  onChange={e => setNewParticipant(e.target.value)}
                  onKeyPress={e => e.key === 'Enter' && addParticipant()}
                  placeholder="Nom (personne ou famille)"
                  className="flex-1 px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                />
                <button onClick={addParticipant} className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700">
                  <Plus size={20} />
                </button>
              </div>

              {participants.length === 0 ? (
                <p className="text-gray-500 text-center mt-4">Ajoutez vos premiers participants pour commencer</p>
              ) : (
                <div className="space-y-4">
                  {participants.map(p => {
                    const stay = participantStays[p] || {};
                    const isEditing = editingParticipant === p;
                    
                    return (
                      <div key={p} className="border rounded-lg p-4 bg-gray-50">
                        <div className="flex items-center justify-between mb-3">
                          <div>
                            <h3 className="font-bold text-lg text-indigo-700">{p}</h3>
                            <div className="flex gap-4 text-sm text-gray-600 mt-1">
                              <span><User size={14} className="inline" /> {stay.adults || 1} adulte{(stay.adults || 1) > 1 ? 's' : ''}</span>
                              {stay.children > 0 && (
                                <span>👶 {stay.children} enfant{stay.children > 1 ? 's' : ''}</span>
                              )}
                              {stay.arrival && stay.departure && (
                                <span>📅 {new Date(stay.arrival).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} → {new Date(stay.departure).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</span>
                              )}
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <button 
                              onClick={() => setEditingParticipant(isEditing ? null : p)}
                              className="text-indigo-600 hover:text-indigo-800"
                            >
                              <Edit2 size={18} />
                            </button>
                            <button onClick={() => {
                              setParticipants(participants.filter(x => x !== p));
                              const newStays = { ...participantStays };
                              delete newStays[p];
                              setParticipantStays(newStays);
                            }} className="text-red-500 hover:text-red-700">
                              <Trash2 size={18} />
                            </button>
                          </div>
                        </div>
                        
                        {isEditing && (
                          <div className="space-y-4 mt-4 border-t pt-4">
                            <div className="bg-blue-50 p-3 rounded-lg">
                              <h4 className="font-semibold mb-2 flex items-center gap-2">
                                <Users size={16} /> Composition du groupe
                              </h4>
                              <div className="grid md:grid-cols-3 gap-3">
                                <div>
                                  <label className="block text-sm font-medium mb-1">Adultes</label>
                                  <input
                                    type="number"
                                    min="0"
                                    value={stay.adults || 1}
                                    onChange={e => updateParticipantStay(p, 'adults', parseInt(e.target.value) || 1)}
                                    className="w-full px-3 py-2 border rounded focus:ring-2 focus:ring-indigo-500"
                                  />
                                </div>
                                <div>
                                  <label className="block text-sm font-medium mb-1">Enfants</label>
                                  <input
                                    type="number"
                                    min="0"
                                    value={stay.children || 0}
                                    onChange={e => updateParticipantStay(p, 'children', parseInt(e.target.value) || 0)}
                                    className="w-full px-3 py-2 border rounded focus:ring-2 focus:ring-indigo-500"
                                  />
                                </div>
                                <div>
                                  <label className="block text-sm font-medium mb-1">Coeff. enfant</label>
                                  <input
                                    type="number"
                                    step="0.1"
                                    min="0"
                                    max="1"
                                    value={stay.childWeight || 0.5}
                                    onChange={e => updateParticipantStay(p, 'childWeight', parseFloat(e.target.value) || 0.5)}
                                    className="w-full px-3 py-2 border rounded focus:ring-2 focus:ring-indigo-500"
                                  />
                                </div>
                              </div>
                            </div>
                            
                            <div className="bg-green-50 p-3 rounded-lg">
                              <h4 className="font-semibold mb-2">📅 Dates du séjour</h4>
                              <div className="grid md:grid-cols-2 gap-4">
                                <div>
                                  <label className="block text-sm font-medium mb-1">Arrivée</label>
                                  <input
                                    type="date"
                                    value={stay.arrival || ''}
                                    onChange={e => updateParticipantStay(p, 'arrival', e.target.value)}
                                    className="w-full px-3 py-2 border rounded focus:ring-2 focus:ring-indigo-500"
                                  />
                                </div>
                                <div>
                                  <label className="block text-sm font-medium mb-1">Heure</label>
                                  <input
                                    type="time"
                                    value={stay.arrivalTime || ''}
                                    onChange={e => updateParticipantStay(p, 'arrivalTime', e.target.value)}
                                    className="w-full px-3 py-2 border rounded focus:ring-2 focus:ring-indigo-500"
                                  />
                                </div>
                                <div>
                                  <label className="block text-sm font-medium mb-1">Départ</label>
                                  <input
                                    type="date"
                                    value={stay.departure || ''}
                                    onChange={e => updateParticipantStay(p, 'departure', e.target.value)}
                                    className="w-full px-3 py-2 border rounded focus:ring-2 focus:ring-indigo-500"
                                  />
                                </div>
                                <div>
                                  <label className="block text-sm font-medium mb-1">Heure</label>
                                  <input
                                    type="time"
                                    value={stay.departureTime || ''}
                                    onChange={e => updateParticipantStay(p, 'departureTime', e.target.value)}
                                    className="w-full px-3 py-2 border rounded focus:ring-2 focus:ring-indigo-500"
                                  />
                                </div>
                              </div>
                            </div>

                            <div className="bg-amber-50 p-3 rounded-lg">
                              <div className="flex items-center justify-between mb-2">
                                <h4 className="font-semibold flex items-center gap-2">
                                  <Package size={16} /> Ce qu'apporte {p}
                                </h4>
                                <button
                                  onClick={() => addBrings(p)}
                                  className="text-sm px-3 py-1 bg-amber-600 text-white rounded hover:bg-amber-700"
                                >
                                  <Plus size={16} className="inline" /> Ajouter
                                </button>
                              </div>
                                                              <div className="space-y-2">
                                {(stay.brings || []).map((item, idx) => (
                                  <div key={idx} className="flex gap-2">
                                    <input
                                      type="text"
                                      value={item.item}
                                      onChange={e => updateBrings(p, idx, 'item', e.target.value)}
                                      placeholder="Article"
                                      className="flex-1 px-3 py-2 border rounded text-sm focus:ring-2 focus:ring-indigo-500"
                                    />
                                    <select
                                      value={item.type}
                                      onChange={e => updateBrings(p, idx, 'type', e.target.value)}
                                      className="px-3 py-2 border rounded text-sm focus:ring-2 focus:ring-indigo-500"
                                    >
                                      {Object.entries(bringsTypeLabels).map(([key, label]) => (
                                        <option key={key} value={key}>{label}</option>
                                      ))}
                                    </select>
                                    <button
                                      onClick={() => deleteBrings(p, idx)}
                                      className="px-3 py-2 bg-red-500 text-white rounded hover:bg-red-600"
                                    >
                                      <Trash2 size={16} />
                                    </button>
                                  </div>
                                ))}
                                {(!stay.brings || stay.brings.length === 0) && (
                                  <p className="text-sm text-gray-500 italic">Aucun article défini</p>
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'presence' && (
            <div>
              <h2 className="text-2xl font-bold text-gray-800 mb-4">Présences aux repas</h2>
              {dates.length === 0 || participants.length === 0 ? (
                <p className="text-gray-500">Définissez d'abord les séjours des participants.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="bg-indigo-100">
                        <th className="border p-2 text-left">Date</th>
                        <th className="border p-2 text-left">Repas</th>
                        {participants.map(p => (
                          <th key={p} className="border p-2 text-center">{p}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {dates.flatMap(date => 
                        mealTypes.map(({ id, label }) => (
                          <tr key={`${date}-${id}`} className="hover:bg-gray-50">
                            <td className="border p-2 text-sm">{new Date(date).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}</td>
                            <td className="border p-2">{label}</td>
                            {participants.map(p => (
                              <td key={p} className="border p-2 text-center">
                                <button
                                  onClick={() => togglePresence(p, date, id)}
                                  className={`w-8 h-8 rounded ${
                                    presence[`${p}-${date}-${id}`]
                                      ? 'bg-green-500 text-white'
                                      : 'bg-gray-200 text-gray-400'
                                  }`}
                                >
                                  {presence[`${p}-${date}-${id}`] ? <Check size={20} /> : <X size={20} />}
                                </button>
                              </td>
                            ))}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'meals' && (
            <div>
              <h2 className="text-2xl font-bold text-gray-800 mb-4">Planification des repas</h2>
              {dates.length === 0 ? (
                <p className="text-gray-500">Définissez d'abord les séjours des participants.</p>
              ) : (
                <div className="space-y-6">
                  {dates.map(date => (
                    <div key={date} className="border rounded-lg p-4">
                      <h3 className="font-bold text-lg mb-3">{new Date(date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
                      <div className="space-y-3">
                        {mealTypes.map(({ id, label }) => {
                          const meal = meals.find(m => m.date === date && m.type === id);
                          const isEditing = editingMeal?.date === date && editingMeal?.type === id;
                          const attendees = participants.filter(p => presence[`${p}-${date}-${id}`]);
                          const availableBrings = getAllBrings().filter(b => b.type === 'food' || b.type === 'drink');
                          
                          return (
                            <div key={id} className="bg-gray-50 p-3 rounded-lg">
                              <div className="flex items-center justify-between mb-2">
                                <div>
                                  <span className="font-semibold text-indigo-700">{label}</span>
                                  <span className="text-sm text-gray-500 ml-2">({attendees.length} groupe{attendees.length > 1 ? 's' : ''})</span>
                                </div>
                                <div className="flex gap-2">
                                  {!meal ? (
                                    <button onClick={() => addMeal(date, id)} className="text-sm px-3 py-1 bg-indigo-600 text-white rounded hover:bg-indigo-700">
                                      Ajouter
                                    </button>
                                  ) : (
                                    <>
                                      <button onClick={() => setEditingMeal(isEditing ? null : { date, type: id })} className="text-indigo-600 hover:text-indigo-800">
                                        <Edit2 size={18} />
                                      </button>
                                      <button onClick={() => deleteMeal(date, id)} className="text-red-500 hover:text-red-700">
                                        <Trash2 size={18} />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>
                              {meal && (
                                <div className="space-y-2 mt-3">
                                  {isEditing ? (
                                    <>
                                      {availableBrings.length > 0 && (
                                        <div className="bg-amber-100 p-2 rounded mb-3">
                                          <p className="text-sm font-medium mb-2">📦 Provisions disponibles (cliquez pour ajouter) :</p>
                                          <div className="flex flex-wrap gap-2">
                                            {availableBrings.map((bring, idx) => (
                                              <button
                                                key={idx}
                                                onClick={() => addMealItem(date, id, { item: bring.item, responsible: bring.participant })}
                                                className="text-xs px-2 py-1 bg-white border border-amber-300 rounded hover:bg-amber-50"
                                              >
                                                {bring.item} ({bring.participant})
                                              </button>
                                            ))}
                                          </div>
                                        </div>
                                      )}
                                      {meal.items.map((item, idx) => (
                                        <div key={idx} className="flex gap-2">
                                          <input
                                            type="text"
                                            value={item.item}
                                            onChange={e => updateMealItem(date, id, idx, 'item', e.target.value)}
                                            placeholder="Plat / Ingrédient"
                                            className="flex-1 px-3 py-2 border rounded focus:ring-2 focus:ring-indigo-500"
                                          />
                                          <select
                                            value={item.responsible}
                                            onChange={e => updateMealItem(date, id, idx, 'responsible', e.target.value)}
                                            className="px-3 py-2 border rounded focus:ring-2 focus:ring-indigo-500"
                                          >
                                            <option value="">Qui ?</option>
                                            {participants.map(p => <option key={p} value={p}>{p}</option>)}
                                          </select>
                                          <button 
                                            onClick={() => deleteMealItem(date, id, idx)}
                                            className="px-3 py-2 bg-red-500 text-white rounded hover:bg-red-600"
                                          >
                                            <Trash2 size={18} />
                                          </button>
                                        </div>
                                      ))}
                                      <button 
                                        onClick={() => addMealItem(date, id)}
                                        className="text-sm px-3 py-2 bg-green-600 text-white rounded hover:bg-green-700 flex items-center gap-1"
                                      >
                                        <Plus size={16} /> Ajouter manuellement
                                      </button>
                                    </>
                                  ) : (
                                    <div className="space-y-1">
                                      {meal.items.length === 0 ? (
                                        <p className="text-gray-500 italic text-sm">Menu non défini</p>
                                      ) : (
                                        meal.items.map((item, idx) => (
                                          <div key={idx} className="text-sm">
                                            <span className="font-medium">{item.item}</span>
                                            {item.responsible && <span className="text-gray-600"> → {item.responsible}</span>}
                                          </div>
                                        ))
                                      )}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'expenses' && (
            <div>
              <h2 className="text-2xl font-bold text-gray-800 mb-4">Dépenses</h2>
              <div className="flex gap-2 mb-4">
                <button onClick={addExpense} className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 flex items-center gap-2">
                  <Plus size={20} /> Ajouter une dépense
                </button>
              </div>

              {getUnusedBrings().length > 0 && (
                <div className="bg-amber-100 p-4 rounded-lg mb-4 border-l-4 border-amber-500">
                  <h3 className="font-semibold mb-2 flex items-center gap-2">
                    <Package size={18} /> Provisions à convertir en dépenses (cliquez pour ajouter) :
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {getUnusedBrings().map((bring, idx) => (
                      <button
                        key={idx}
                        onClick={() => addExpenseFromBring(bring)}
                        className="px-3 py-2 bg-white border-2 border-amber-300 rounded-lg hover:bg-amber-50 text-sm font-medium flex items-center gap-2"
                      >
                        {bringsTypeLabels[bring.type]?.split(' ')[0]} {bring.item} 
                        <span className="text-gray-600">({bring.participant})</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-3">
                {expenses.map(exp => {
                  const isEditing = editingExpense === exp.id;
                  
                  return (
                    <div key={exp.id} className="bg-gray-50 p-4 rounded-lg border">
                      {isEditing ? (
                        <div className="space-y-3">
                          <input
                            type="text"
                            value={exp.description}
                            onChange={e => updateExpense(exp.id, 'description', e.target.value)}
                            placeholder="Description"
                            className="w-full px-3 py-2 border rounded focus:ring-2 focus:ring-indigo-500"
                          />
                          <div className="grid md:grid-cols-3 gap-3">
                            <input
                              type="number"
                              step="0.01"
                              value={exp.amount}
                              onChange={e => updateExpense(exp.id, 'amount', e.target.value)}
                              placeholder="Montant (€)"
                              className="px-3 py-2 border rounded focus:ring-2 focus:ring-indigo-500"
                            />
                            <select
                              value={exp.paidBy}
                              onChange={e => updateExpense(exp.id, 'paidBy', e.target.value)}
                              className="px-3 py-2 border rounded focus:ring-2 focus:ring-indigo-500"
                            >
                              <option value="">Payé par...</option>
                              {participants.map(p => <option key={p} value={p}>{p}</option>)}
                            </select>
                            <select
                              value={exp.category}
                              onChange={e => updateExpense(exp.id, 'category', e.target.value)}
                              className="px-3 py-2 border rounded focus:ring-2 focus:ring-indigo-500"
                            >
                              <option value="repas">Repas</option>
                              <option value="logement">Logement</option>
                              <option value="transport">Transport</option>
                              <option value="activité">Activité</option>
                              <option value="autre">Autre</option>
                            </select>
                          </div>
                          
                          <div className="bg-blue-50 p-3 rounded-lg">
                            <label className="block text-sm font-medium mb-2">Mode de répartition</label>
                            <select
                              value={exp.splitType || 'equal'}
                              onChange={e => updateExpense(exp.id, 'splitType', e.target.value)}
                              className="w-full px-3 py-2 border rounded focus:ring-2 focus:ring-indigo-500"
                            >
                              <option value="by_nights">Par nuitées (logement)</option>
                              <option value="by_meal">Par repas spécifique</option>
                              <option value="equal">Équitable (tous)</option>
                              <option value="custom">Personnalisé</option>
                            </select>
                            
                            {exp.splitType === 'by_meal' && (
                              <div className="grid md:grid-cols-2 gap-3 mt-3">
                                <select
                                  value={exp.mealDate || ''}
                                  onChange={e => updateExpense(exp.id, 'mealDate', e.target.value)}
                                  className="px-3 py-2 border rounded focus:ring-2 focus:ring-indigo-500"
                                >
                                  <option value="">Choisir une date...</option>
                                  {dates.map(d => (
                                    <option key={d} value={d}>
                                      {new Date(d).toLocaleDateString('fr-FR')}
                                    </option>
                                  ))}
                                </select>
                                <select
                                  value={exp.mealType || ''}
                                  onChange={e => updateExpense(exp.id, 'mealType', e.target.value)}
                                  className="px-3 py-2 border rounded focus:ring-2 focus:ring-indigo-500"
                                >
                                  <option value="">Choisir un repas...</option>
                                  {mealTypes.map(mt => (
                                    <option key={mt.id} value={mt.id}>{mt.label}</option>
                                  ))}
                                </select>
                              </div>
                            )}
                            
                            {exp.splitType === 'custom' && (
                              <div className="mt-3 space-y-2">
                                <p className="text-sm text-gray-600">Parts pour chaque participant :</p>
                                {participants.map(p => (
                                  <div key={p} className="flex items-center gap-2">
                                    <label className="w-32 text-sm">{p}</label>
                                    <input
                                      type="number"
                                      step="0.1"
                                      min="0"
                                      value={exp.customSplit?.[p] || 0}
                                      onChange={e => {
                                        const newSplit = { ...(exp.customSplit || {}), [p]: parseFloat(e.target.value) || 0 };
                                        updateExpense(exp.id, 'customSplit', newSplit);
                                      }}
                                      className="flex-1 px-3 py-2 border rounded focus:ring-2 focus:ring-indigo-500"
                                    />
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                          
                          <div className="flex gap-2 justify-end">
                            <button 
                              onClick={() => setEditingExpense(null)}
                              className="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700 flex items-center gap-2"
                            >
                              <Save size={18} /> OK
                            </button>
                            <button 
                              onClick={() => deleteExpense(exp.id)}
                              className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600"
                            >
                              <Trash2 size={18} />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-3">
                              <span className="text-2xl">{categoryLabels[exp.category]?.split(' ')[0] || '📦'}</span>
                              <div>
                                <p className="font-semibold text-lg">{exp.description || 'Sans description'}</p>
                                <p className="text-sm text-gray-600">
                                  {parseFloat(exp.amount).toFixed(2)} € • Payé par {exp.paidBy || '?'} • {splitTypeLabels[exp.splitType] || 'Équitable'}
                                </p>
                              </div>
                            </div>
                          </div>
                          <button 
                            onClick={() => setEditingExpense(exp.id)}
                            className="text-indigo-600 hover:text-indigo-800"
                          >
                            <Edit2 size={20} />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'balance' && (
            <div>
              <h2 className="text-2xl font-bold text-gray-800 mb-4">Équilibre des comptes</h2>
              {participants.length === 0 || expenses.length === 0 ? (
                <p className="text-gray-500">Ajoutez des participants et des dépenses.</p>
              ) : (() => {
                const { balances, settlements, shares, totals } = calculateBalances();
                const totalExpenses = expenses.reduce((sum, exp) => sum + parseFloat(exp.amount), 0);
                
                return (
                  <div className="space-y-6">
                    <div className="bg-indigo-50 p-4 rounded-lg">
                      <h3 className="font-bold text-lg">Total des dépenses: {totalExpenses.toFixed(2)} €</h3>
                    </div>

                    <div>
                      <h3 className="font-bold text-lg mb-3">Répartition</h3>
                      <div className="grid md:grid-cols-2 gap-3">
                        {participants.map(p => (
                          <div key={p} className="bg-gray-50 p-3 rounded-lg">
                            <p className="font-semibold">{p}</p>
                            <p className="text-sm text-gray-600">A payé: {totals[p].toFixed(2)} €</p>
                            <p className="text-sm text-gray-600">Doit payer: {shares[p].toFixed(2)} €</p>
                            <p className="text-sm text-gray-500">{calculateNights(p).toFixed(1)} unités-nuitées</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="font-bold text-lg mb-3">Soldes</h3>
                      <div className="grid md:grid-cols-3 gap-3">
                        {participants.map(p => (
                          <div key={p} className={`p-3 rounded-lg ${balances[p] > 0 ? 'bg-green-50' : balances[p] < 0 ? 'bg-red-50' : 'bg-gray-50'}`}>
                            <p className="font-semibold">{p}</p>
                            <p className={`text-lg font-bold ${balances[p] > 0 ? 'text-green-600' : balances[p] < 0 ? 'text-red-600' : 'text-gray-600'}`}>
                              {balances[p] > 0 ? '+' : ''}{balances[p].toFixed(2)} €
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="font-bold text-lg mb-3">Remboursements à effectuer</h3>
                      {settlements.length === 0 ? (
                        <p className="text-gray-500">Tous les comptes sont équilibrés !</p>
                      ) : (
                        <div className="space-y-2">
                          {settlements.map((s, i) => (
                            <div key={i} className="bg-yellow-50 p-4 rounded-lg border-l-4 border-yellow-500">
                              <p className="font-medium">
                                <span className="text-red-600">{s.from}</span> doit <span className="text-green-600">{s.amount} €</span> à <span className="text-blue-600">{s.to}</span>
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}