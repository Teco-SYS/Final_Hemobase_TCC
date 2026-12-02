import { useEffect, useMemo, useState } from 'react'
import { doadoresApi, funcionariosApi, situacoesApi, tiposBloqueioApi } from '../lib/api'
import { digits, formatDate, formatDatesInText, maskCpf } from '../lib/utils'

const AUTH_KEY = 'hemobanco_auth_bloqueios'

function lerAuthBloqueios() {
  try {
    return JSON.parse(sessionStorage.getItem(AUTH_KEY) || 'null')
  } catch {
    return null
  }
}

const FORM_VAZIO = { tipo_bloqueio_id: '', motivo: '', data_limite: '' }

// prazo_dias nulo = bloqueio definitivo
const ehDefinitivo = (tipo) => !tipo || tipo.prazo_dias == null || tipo.prazo_dias === ''

function DoadoresBloqueadosContent() {
  const [situacoes, setSituacoes] = useState([])
  const [doadores, setDoadores] = useState([])
  const [tiposBloqueio, setTiposBloqueio] = useState([])
  const [cpfBusca, setCpfBusca] = useState('')
  const [query, setQuery] = useState({ cpf: '', nome: '', motivo: '' })
  const [applied, setApplied] = useState({ cpf: '', nome: '', motivo: '' })
  const [form, setForm] = useState(FORM_VAZIO)
  const [editId, setEditId] = useState(null)
  const [alert, setAlert] = useState(null)
  const [loading, setLoading] = useState(false)

  async function carregar() {
    const [s, d, t] = await Promise.all([
      situacoesApi.listar(),
      doadoresApi.listar(),
      tiposBloqueioApi.listar(),
    ])
    setSituacoes(s || [])
    setDoadores(d || [])
    setTiposBloqueio(t || [])
  }

  useEffect(() => {
    carregar().catch((e) =>
      setAlert({
        kind: 'error',
        text: formatDatesInText(`API: ${e.message}. Suba o backend na porta 3000.`),
      })
    )
  }, [])

  const doadorEncontrado = useMemo(() => {
    const cpf = digits(cpfBusca)
    if (cpf.length !== 11) return null
    return doadores.find((d) => digits(d.cpf || '') === cpf) || null
  }, [cpfBusca, doadores])

  const tipoSelecionado = useMemo(
    () => tiposBloqueio.find((t) => String(t.id) === String(form.tipo_bloqueio_id)) || null,
    [tiposBloqueio, form.tipo_bloqueio_id]
  )
  const definitivoSelecionado = !!tipoSelecionado && ehDefinitivo(tipoSelecionado)
  const tiposTemporarios = tiposBloqueio.filter((t) => !ehDefinitivo(t))
  const tiposDefinitivos = tiposBloqueio.filter((t) => ehDefinitivo(t))

  const bloqueios = useMemo(
    () => (situacoes || []).filter((s) => s.tipo_bloqueio_id != null),
    [situacoes]
  )

  const filtrados = useMemo(() => {
    const cpf = digits(applied.cpf)
    const nome = applied.nome.trim().toLowerCase()
    const motivo = applied.motivo.trim().toLowerCase()
    return bloqueios.filter((s) => {
      const doador = doadores.find((d) => d.id === s.doador_id)
      if (cpf && !digits(doador?.cpf || '').includes(cpf)) return false
      if (nome && !(doador?.nome || '').toLowerCase().includes(nome)) return false
      if (motivo && !(s.motivo || s.descricao || '').toLowerCase().includes(motivo)) return false
      return true
    })
  }, [bloqueios, doadores, applied])

  function addDaysIso(days) {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    d.setDate(d.getDate() + Number(days))
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${y}-${m}-${day}`
  }

  function onForm(field) {
    return (e) => {
      const value = e.target.value
      setForm((f) => {
        const next = { ...f, [field]: value }
        if (field === 'tipo_bloqueio_id') {
          const tipo = tiposBloqueio.find((t) => String(t.id) === String(value))
          if (tipo) {
            // data limite automática pelo prazo do tipo (definitivo = sem data)
            next.data_limite = ehDefinitivo(tipo) ? '' : addDaysIso(tipo.prazo_dias)
            // sugere o motivo com a descrição do tipo; o usuário pode editar depois
            next.motivo = tipo.descricao
          } else {
            next.data_limite = ''
          }
        }
        return next
      })
    }
  }

  function iniciarEdicao(s) {
    const doador = doadores.find((d) => d.id === s.doador_id)
    setEditId(s.id)
    setCpfBusca(maskCpf(doador?.cpf || ''))
    setForm({
      tipo_bloqueio_id: s.tipo_bloqueio_id ? String(s.tipo_bloqueio_id) : '',
      motivo: s.motivo || s.descricao || '',
      data_limite: s.data_limite ? String(s.data_limite).slice(0, 10) : '',
    })
    setAlert(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function cancelarEdicao() {
    setEditId(null)
    setCpfBusca('')
    setForm(FORM_VAZIO)
    setAlert(null)
  }

  async function submitAdd(e) {
    e.preventDefault()
    setAlert(null)
    if (!doadorEncontrado) {
      setAlert({ kind: 'error', text: 'Informe um CPF de doador cadastrado (11 dígitos).' })
      return
    }
    if (!form.tipo_bloqueio_id) {
      setAlert({ kind: 'error', text: 'Selecione o tipo de bloqueio.' })
      return
    }
    const motivo = form.motivo.trim() || tipoSelecionado?.descricao || ''
    if (!motivo) {
      setAlert({ kind: 'error', text: 'Informe o motivo do bloqueio.' })
      return
    }
    if (!definitivoSelecionado && !form.data_limite) {
      setAlert({ kind: 'error', text: 'Informe a data limite do bloqueio temporário.' })
      return
    }

    const payload = {
      descricao: motivo.slice(0, 50),
      tipo_bloqueio_id: Number(form.tipo_bloqueio_id),
      motivo: motivo.slice(0, 200),
      data_limite: definitivoSelecionado ? null : form.data_limite,
      doador_id: Number(doadorEncontrado.id),
    }

    setLoading(true)
    try {
      if (editId) {
        await situacoesApi.atualizar(editId, payload)
      } else {
        await situacoesApi.criar(payload)
      }
      await carregar()
      setEditId(null)
      setCpfBusca('')
      setForm(FORM_VAZIO)
      setAlert({
        kind: 'success',
        text: editId ? 'Bloqueio atualizado.' : 'Bloqueio registrado no banco.',
      })
    } catch (err) {
      setAlert({
        kind: 'error',
        text: formatDatesInText(err.message || 'Erro ao salvar bloqueio.'),
      })
    } finally {
      setLoading(false)
    }
  }

  async function remover(id) {
    try {
      await situacoesApi.deletar(id)
      if (editId === id) cancelarEdicao()
      await carregar()
      setAlert({ kind: 'success', text: 'Bloqueio removido.' })
    } catch (err) {
      setAlert({ kind: 'error', text: formatDatesInText(err.message) })
    }
  }

  const doadorLabel = (id) => {
    const d = doadores.find((x) => x.id === id)
    return d ? `${d.nome} (${d.cpf})` : `Doador #${id}`
  }
  const tipoLabel = (id) => tiposBloqueio.find((t) => t.id === id)?.descricao || id

  const cpfCompleto = digits(cpfBusca).length === 11
  const textoDoador = !cpfCompleto
    ? 'Digite o CPF completo'
    : doadorEncontrado
      ? doadorEncontrado.nome
      : 'Doador não encontrado'

  return (
    <section className="page-section">
      <h2 className="page-title">Doadores bloqueados</h2>
      {alert ? <div className={`alert alert-${alert.kind} show`}>{alert.text}</div> : null}

      <div className="form-container bloqueio-card">
        <h3 className="section-subtitle">
          <span className="i i-plus" /> {editId ? `Editar bloqueio #${editId}` : 'Adicionar bloqueio'}
        </h3>
        <form onSubmit={submitAdd}>
          <div className="form-row">
            <div className="form-group">
              <label>CPF do doador *</label>
              <input
                value={cpfBusca}
                onChange={(e) => setCpfBusca(maskCpf(e.target.value))}
                placeholder="000.000.000-00"
                disabled={!!editId}
                required
              />
            </div>
            <div className="form-group">
              <label>Doador</label>
              <input
                type="text"
                value={textoDoador}
                readOnly
                disabled
                className={
                  cpfCompleto
                    ? doadorEncontrado
                      ? 'campo-doador-ok'
                      : 'campo-doador-erro'
                    : ''
                }
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Tipo de bloqueio *</label>
              <select value={form.tipo_bloqueio_id} onChange={onForm('tipo_bloqueio_id')} required>
                <option value="">Selecione...</option>
                <optgroup label="Temporários">
                  {tiposTemporarios.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.descricao} ({t.prazo_dias} dias)
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Definitivos">
                  {tiposDefinitivos.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.descricao}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
            <div className="form-group">
              <label>Data limite</label>
              <input
                type="date"
                value={form.data_limite}
                onChange={onForm('data_limite')}
                disabled={definitivoSelecionado}
              />
              {definitivoSelecionado ? (
                <p style={{ fontSize: 12, color: '#888', marginTop: 4 }}>
                  Bloqueio definitivo: sem data limite.
                </p>
              ) : null}
            </div>
          </div>

          <div className="form-group">
            <label>Motivo *</label>
            <input
              type="text"
              value={form.motivo}
              onChange={onForm('motivo')}
              maxLength={200}
              placeholder="Descreva o motivo do bloqueio"
              required
            />
          </div>

          <div className="form-actions">
            <button type="submit" className="btn btn-dark" disabled={loading || !doadorEncontrado}>
              {loading ? 'Salvando...' : editId ? 'Salvar alterações' : 'Adicionar bloqueio'}
            </button>
            {editId ? (
              <button
                type="button"
                className="btn btn-outline"
                style={{ marginLeft: 10 }}
                onClick={cancelarEdicao}
              >
                Cancelar
              </button>
            ) : null}
          </div>
        </form>
      </div>

      <div className="form-container bloqueio-card" style={{ marginTop: 20 }}>
        <h3 className="section-subtitle">
          <span className="i i-search" /> Pesquisar
        </h3>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            setApplied(query)
          }}
        >
          <div className="form-row">
            <div className="form-group">
              <label>CPF</label>
              <input
                value={query.cpf}
                onChange={(e) => setQuery({ ...query, cpf: maskCpf(e.target.value) })}
              />
            </div>
            <div className="form-group">
              <label>Nome</label>
              <input
                value={query.nome}
                onChange={(e) => setQuery({ ...query, nome: e.target.value })}
              />
            </div>
          </div>
          <div className="form-group">
            <label>Motivo</label>
            <input
              value={query.motivo}
              onChange={(e) => setQuery({ ...query, motivo: e.target.value })}
            />
          </div>
          <div className="form-actions">
            <button type="submit" className="btn btn-dark">
              Pesquisar
            </button>
            <button
              type="button"
              className="btn btn-outline"
              style={{ marginLeft: 10 }}
              onClick={() => {
                setQuery({ cpf: '', nome: '', motivo: '' })
                setApplied({ cpf: '', nome: '', motivo: '' })
              }}
            >
              Limpar
            </button>
          </div>
        </form>
      </div>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Doador</th>
              <th>Tipo bloqueio</th>
              <th>Motivo</th>
              <th>Data limite</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {filtrados.length === 0 ? (
              <tr>
                <td colSpan={5} className="text-center">
                  Nenhum bloqueio encontrado.
                </td>
              </tr>
            ) : (
              filtrados.map((s) => (
                <tr key={s.id} className={editId === s.id ? 'row-editing' : ''}>
                  <td>{doadorLabel(s.doador_id)}</td>
                  <td>
                    <span className="badge-motivo">{tipoLabel(s.tipo_bloqueio_id)}</span>
                  </td>
                  <td>{s.motivo || s.descricao}</td>
                  <td>{s.data_limite ? formatDate(s.data_limite) : 'Indeterminado'}</td>
                  <td className="td-actions">
                    <button
                      type="button"
                      className="btn-edit"
                      title="Editar"
                      onClick={() => iniciarEdicao(s)}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="btn-remover"
                      title="Remover"
                      onClick={() => remover(s.id)}
                    >
                      Excluir
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export default function DoadoresBloqueados() {
  const [auth, setAuth] = useState(() => lerAuthBloqueios())
  const [matricula, setMatricula] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [loading, setLoading] = useState(false)

  async function desbloquear(e) {
    e.preventDefault()
    setErro('')
    setLoading(true)
    try {
      const user = await funcionariosApi.autenticar({
        matricula: matricula.trim().toUpperCase(),
        senha,
        exigir_nivel: 2,
      })
      sessionStorage.setItem(AUTH_KEY, JSON.stringify(user))
      setAuth(user)
    } catch (err) {
      setErro(err.message || 'Falha na autenticação.')
    } finally {
      setLoading(false)
    }
  }

  function bloquearAcesso() {
    sessionStorage.removeItem(AUTH_KEY)
    setAuth(null)
    setMatricula('')
    setSenha('')
  }

  if (!auth) {
    return (
      <section className="page-section">
        <h2 className="page-title">Doadores bloqueados</h2>
        <p className="page-subtitle">
          Área restrita a colaboradores com <strong>nível supervisor</strong>.
        </p>
        <div className="form-container" style={{ maxWidth: 420, margin: '24px auto' }}>
          <h3 className="section-subtitle">Autenticação necessária</h3>
          {erro ? <div className="alert alert-error show">{erro}</div> : null}
          <form onSubmit={desbloquear}>
            <div className="form-group">
              <label>Matrícula do colaborador supervisor *</label>
              <input
                value={matricula}
                onChange={(e) => setMatricula(e.target.value)}
                placeholder="FUNC-0001"
                required
              />
            </div>
            <div className="form-group">
              <label>Senha *</label>
              <input
                type="password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>
            <p style={{ fontSize: 12, color: '#888', marginBottom: 12 }}>
              Acesso restrito a colaboradores com nível <strong>Supervisor</strong>.
            </p>
            <div className="form-actions">
              <button type="submit" className="btn btn-dark" disabled={loading}>
                {loading ? 'Validando...' : 'Entrar na área de bloqueios'}
              </button>
            </div>
          </form>
        </div>
      </section>
    )
  }

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 8, padding: '0 8px' }}>
        <button type="button" className="btn btn-outline" onClick={bloquearAcesso}>
          Encerrar acesso supervisor ({auth.nome})
        </button>
      </div>
      <DoadoresBloqueadosContent />
    </>
  )
}
