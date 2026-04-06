import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  startAssessment,
  continueAssessment,
  finishAssessment,
  generateWelcomeMessage,
  CEFR_DESCRIPTIONS,
  type AssessmentMessage,
} from '../skills/assessmentSkill'
import { updateUserProfile } from '../lib/supabase'
import { useUserProfileStore } from '../store/userProfile'

const TOTAL_QUESTIONS = 10

export default function Onboarding() {
  const navigate = useNavigate()
  const { userId, refreshProfile, profile, setProfile } = useUserProfileStore()

  const [messages, setMessages] = useState<AssessmentMessage[]>([])
  const [input, setInput] = useState('')
  const [questionNumber, setQuestionNumber] = useState(0)
  const [loading, setLoading] = useState(true)
  const [finalizing, setFinalizing] = useState(false)
  const [finalizingStep, setFinalizingStep] = useState('')
  const [finalizeError, setFinalizeError] = useState<string | null>(null)
  const [finalizingSeconds, setFinalizingSeconds] = useState(0)
  const [finished, setFinished] = useState(false)
  const [result, setResult] = useState<{ level: string; welcome: string } | null>(null)
  const [initError, setInitError] = useState<string | null>(null)

  const bottomRef = useRef<HTMLDivElement>(null)
  const finalizingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Contador de segundos enquanto está finalizando
  useEffect(() => {
    if (finalizing && !finalizeError) {
      setFinalizingSeconds(0)
      finalizingTimerRef.current = setInterval(() => {
        setFinalizingSeconds((s) => s + 1)
      }, 1000)
    } else {
      if (finalizingTimerRef.current) clearInterval(finalizingTimerRef.current)
    }
    return () => {
      if (finalizingTimerRef.current) clearInterval(finalizingTimerRef.current)
    }
  }, [finalizing, finalizeError])

  async function initAssessment() {
    setLoading(true)
    setInitError(null)
    try {
      const firstMessage = await startAssessment()
      setMessages([{ role: 'assistant', content: firstMessage }])
      setQuestionNumber(1)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido'
      console.error('[Onboarding] Erro ao iniciar assessment:', msg)
      setInitError(msg)
    } finally {
      setLoading(false)
    }
  }

  // Inicia o assessment assim que a página carrega
  useEffect(() => {
    initAssessment()
  }, [])

  // Auto-scroll para a última mensagem
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function handleSend() {
    if (!input.trim() || loading) return

    const userMessage = input.trim()
    setInput('')
    setLoading(true)

    const updatedMessages: AssessmentMessage[] = [
      ...messages,
      { role: 'user', content: userMessage },
    ]
    setMessages(updatedMessages)

    const nextQuestion = questionNumber + 1

    try {
      const response = await continueAssessment(updatedMessages, userMessage, nextQuestion)
      const msgsWithResponse: AssessmentMessage[] = [
        ...updatedMessages,
        { role: 'assistant', content: response },
      ]
      setMessages(msgsWithResponse)
      setQuestionNumber(nextQuestion)
      setLoading(false)

      // Após a última pergunta ser respondida, auto-inicia a finalização
      if (nextQuestion >= TOTAL_QUESTIONS) {
        setFinalizing(true)
        setFinalizeError(false)
        await runFinalization(msgsWithResponse)
      }
    } catch (err) {
      console.error('[Onboarding] Erro na pergunta:', err)
      setMessages((prev) => [...prev, {
        role: 'assistant',
        content: `Ops, tive um problema de conexão. Pode responder novamente?`,
      }])
      setLoading(false)
    }
  }

  async function runFinalization(msgs: AssessmentMessage[]) {
    try {
      setFinalizingStep('Analisando suas respostas...')
      const assessmentResult = await finishAssessment(msgs)

      setFinalizingStep('Gerando seu relatório personalizado...')
      const welcome = await generateWelcomeMessage(assessmentResult)

      setFinalizingStep('Salvando seu perfil...')
      const levelValue = (assessmentResult.level ?? 'A2') as any
      const weakAreas = Array.isArray(assessmentResult.weak_areas) ? assessmentResult.weak_areas : ['grammar']
      const strongAreas = Array.isArray(assessmentResult.strong_areas) ? assessmentResult.strong_areas : ['vocabulary']

      // Atualiza o perfil local imediatamente (garante que o Dashboard não redirecione)
      if (profile) {
        setProfile({ ...profile, cefr_level: levelValue, weak_areas: weakAreas, strong_areas: strongAreas })
      }

      if (userId) {
        try {
          await updateUserProfile(userId, {
            cefr_level: levelValue,
            weak_areas: weakAreas,
            strong_areas: strongAreas,
          })
          await refreshProfile()
        } catch (dbErr) {
          console.warn('[Onboarding] Erro ao salvar perfil no banco (perfil local atualizado):', dbErr)
        }
      }

      setResult({ level: assessmentResult.level ?? 'A2', welcome })
      setFinished(true)
    } catch (err) {
      console.error('[Onboarding] Erro na finalização:', err)
      const msg = err instanceof Error ? err.message : 'Erro desconhecido'
      setFinalizeError(msg)
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const progress = Math.round((questionNumber / TOTAL_QUESTIONS) * 100)

  // Tela de resultado final
  if (finished && result) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 to-blue-50 dark:from-slate-900 dark:to-slate-800 px-4">
        <div className="w-full max-w-lg text-center">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl p-8">
            <div className="text-6xl mb-4">🎉</div>
            <div className="inline-flex items-center gap-2 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 px-4 py-2 rounded-full font-bold text-xl mb-4">
              Nível {result.level}
            </div>
            <p className="text-slate-500 dark:text-slate-400 text-sm mb-6">
              {CEFR_DESCRIPTIONS[result.level as keyof typeof CEFR_DESCRIPTIONS]}
            </p>
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed mb-8">
              {result.welcome}
            </p>
            <button
              onClick={() => navigate('/dashboard')}
              className="w-full py-3 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold rounded-xl transition-all shadow-md hover:shadow-lg active:scale-95"
            >
              Ir para o Dashboard 🚀
            </button>
          </div>
        </div>
      </div>
    )
  }

  // Tela de finalização — processa resultado em background
  if (finalizing) {
    if (finalizeError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 to-blue-50 dark:from-slate-900 dark:to-slate-800 px-4">
          <div className="max-w-md text-center bg-white dark:bg-slate-800 rounded-2xl shadow-xl p-8">
            <div className="text-4xl mb-3">⚠️</div>
            <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 mb-2">Erro ao gerar relatório</h2>
            <p className="text-slate-500 dark:text-slate-400 text-sm mb-2">
              A IA demorou para responder ou houve um problema de conexão.
            </p>
            <p className="text-red-400 text-xs font-mono mb-4 bg-red-50 dark:bg-red-900/20 rounded-lg px-3 py-2">
              {finalizeError}
            </p>
            <button
              onClick={() => { setFinalizeError(null); runFinalization(messages) }}
              className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-sm font-semibold"
            >
              Tentar novamente
            </button>
          </div>
        </div>
      )
    }

    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 to-blue-50 dark:from-slate-900 dark:to-slate-800 px-4">
        <div className="max-w-md text-center bg-white dark:bg-slate-800 rounded-2xl shadow-xl p-8">
          <div className="text-5xl mb-5">🎓</div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 mb-3">
            Gerando seu relatório...
          </h2>
          <p className="text-emerald-600 dark:text-emerald-400 text-sm font-medium mb-1">
            {finalizingStep}
          </p>
          <p className="text-slate-400 dark:text-slate-500 text-xs mb-6">
            {finalizingSeconds}s{finalizingSeconds > 15 ? ' — a IA está ocupada, aguarde mais um pouco...' : ''}
          </p>
          <div className="flex justify-center gap-2 mb-4">
            <span className="w-2.5 h-2.5 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
            <span className="w-2.5 h-2.5 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
            <span className="w-2.5 h-2.5 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
          </div>
          {finalizingSeconds >= 35 && (
            <button
              onClick={() => { setFinalizeError(null); runFinalization(messages) }}
              className="text-xs text-slate-400 hover:text-slate-600 underline"
            >
              Está demorando muito? Clique aqui para tentar novamente
            </button>
          )}
        </div>
      </div>
    )
  }

  // Tela de erro ao iniciar (ex: Gemini key inválida)
  if (initError && messages.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 to-blue-50 dark:from-slate-900 dark:to-slate-800 px-4">
        <div className="max-w-md text-center bg-white dark:bg-slate-800 rounded-2xl shadow-xl p-8">
          <div className="text-4xl mb-3">⚠️</div>
          <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 mb-2">Não consegui conectar com a IA</h2>
          <p className="text-slate-500 dark:text-slate-400 text-sm mb-2">
            Verifique se a chave <code className="bg-slate-100 dark:bg-slate-700 px-1 rounded">VITE_GEMINI_API_KEY</code> no arquivo <code className="bg-slate-100 dark:bg-slate-700 px-1 rounded">.env.local</code> está correta.
          </p>
          <p className="text-red-500 text-xs mb-4 font-mono">{initError}</p>
          <button
            onClick={initAssessment}
            className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-sm font-medium"
          >
            Tentar novamente
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-emerald-50 to-blue-50 dark:from-slate-900 dark:to-slate-800">
      {/* Header */}
      <div className="bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 px-4 py-3 flex items-center gap-3">
        <div className="text-2xl">🎓</div>
        <div className="flex-1">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Avaliação de Nível</p>
          <div className="flex items-center gap-2 mt-1">
            <div className="flex-1 bg-slate-200 dark:bg-slate-600 rounded-full h-1.5">
              <div
                className="bg-emerald-500 h-1.5 rounded-full transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {questionNumber}/{TOTAL_QUESTIONS}
            </span>
          </div>
        </div>
      </div>

      {/* Mensagens */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 max-w-2xl mx-auto w-full">
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            {msg.role === 'assistant' && (
              <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center mr-2 flex-shrink-0 mt-1">
                <span className="text-sm">🎓</span>
              </div>
            )}
            <div
              className={`max-w-xs md:max-w-md rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-emerald-500 text-white rounded-tr-sm'
                  : 'bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100 shadow-sm rounded-tl-sm'
              }`}
            >
              {msg.content}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center mr-2 flex-shrink-0">
              <span className="text-sm">🎓</span>
            </div>
            <div className="bg-white dark:bg-slate-700 rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm">
              <div className="flex gap-1">
                <span className="w-2 h-2 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-2 h-2 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-2 h-2 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="bg-white dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 px-4 py-3">
        <div className="max-w-2xl mx-auto flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={loading}
            placeholder="Digite sua resposta em inglês..."
            className="flex-1 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-400 disabled:opacity-50 transition"
          />
          <button
            onClick={handleSend}
            disabled={loading || !input.trim()}
            className="px-5 py-3 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white font-semibold rounded-xl transition-all active:scale-95"
          >
            ➤
          </button>
        </div>
      </div>
    </div>
  )
}
