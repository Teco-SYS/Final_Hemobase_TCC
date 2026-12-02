import { useEffect, useState } from 'react'
import { funcionariosApi, instituicoesApi } from '../lib/api'
import { getUser } from '../lib/storage'

const empty = {
  nome: '',
  matricula: '',
  instituicao_id: '',
  senha: '1234',
  nivel_acesso: '1',
}

export default function CadastroColaboradores() {
  const user = getUser()
  const [form, setForm] = useState(empty)
  const [lista, setLista] = useState([])
  const [instituicoes, setInstituicoes] = useState([])
  const [editId, setEditId] = useState(null)
  const [alert, setAlert] = useState(null)
  const [loading, setLoading] = useState(false)

  async function carregar() {
    const [funcs, insts] = await Promise.all([
      funcionariosApi.listar(),
      instituicoesApi.listar(),
    ])
    setLista(funcs || [])
    setInstituicoes(insts || [])

    if (user?.instituicao_id && !editId) {
      setForm((f) => ({
        ...f,
        instituicao_id: f.instituicao_id || String(user.instituicao_id),
      }))
    }
  }

  useEffect(() => {
    carregar().catch((e) =>
      setAlert({ kind: 'error', text: `API: ${e.message}. Suba o backend na porta 3000.` })
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function onChange(field) {
    return (e) => {
      let value = e.target.value
      if (field === 'matricula') value = value.toUpperCase().trim()
      setForm((f) => ({ ...f, [field]: value }))
    }
  }

  function cancelarEdicao() {
    setEditId(null)
    setForm({
      nome: '',
      matricula: '',
      instituicao_id: user?.instituicao_id ? String(user.instituicao_id) : '',
    })
    setAlert(null)
  }

  function iniciarEdicao(func) {
    setEditId(func.id)
    setForm({
      nome: func.nome || '',
      matricula: func.matricula || '',
      instituicao_id: func.instituicao_id ? String(func.instituicao_id) : '',
      senha: '',
      nivel_acesso: String(func.nivel_acesso ?? 1),
    })
    setAlert(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function submit(e) {
    e.preventDefault()
    setAlert(null)

    if (!form.nome.trim() || !form.matricula.trim() || !form.instituicao_id) {
      setAlert({ kind: 'error', text: 'Preencha nome, matrícula e instituição.' })
      return
    }

    setLoading(true)
    try {
      const payload = {
        nome: form.nome.trim(),
        matricula: form.matricula.trim(),
        instituicao_id: Number(form.instituicao_id),
        nivel_acesso: Number(form.nivel_acesso) || 1,
      }
      if (form.senha && form.senha.trim()) {
        payload.senha = form.senha.trim()
      }

      if (editId) {
        await funcionariosApi.atualizar(editId, payload)
        setAlert({ kind: 'success', text: 'Colaborador atualizado no banco!' })
      } else {
        await funcionariosApi.criar(payload)
        setAlert({ kind: 'success', text: 'Colaborador cadastrado no banco!' })
      }

      await carregar()
      cancelarEdicao()
    } catch (err) {
      setAlert({ kind: 'error', text: err.message || 'Erro ao salvar colaborador.' })
    } finally {
      setLoading(false)
    }
  }

  async function remover(id) {
    if (!window.confirm('Remover este colaborador?')) return
    try {
      await funcionariosApi.deletar(id)
      if (editId === id) cancelarEdicao()
      await carregar()
      setAlert({ kind: 'success', text: 'Colaborador removido.' })
    } catch (err) {
      setAlert({ kind: 'error', text: err.message })
    }
  }

  const nomeInst = (id) => instituicoes.find((i) => i.id === id)?.nome || id

  return (
    <section className="page-section">
      <h2 className="page-title">Cadastro de colaboradores</h2>
      <p className="page-subtitle">
        Funcionários da instituição que operam o Hemobanco (matrícula usada no login).
      </p>
      {alert ? <div className={`alert alert-${alert.kind} show`}>{alert.text}</div> : null}

      <div className="form-container">
        {editId ? (
          <p className="page-subtitle" style={{ marginBottom: 12 }}>
            Editando colaborador #{editId} —{' '}
            <button type="button" className="btn btn-outline" onClick={cancelarEdicao}>
              Cancelar edição
            </button>
          </p>
        ) : null}

        <form onSubmit={submit}>
          <div className="form-group">
            <label>Nome completo *</label>
            <input value={form.nome} onChange={onChange('nome')} required />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Matrícula *</label>
              <input
                value={form.matricula}
                onChange={onChange('matricula')}
                placeholder="FUNC-0005"
                required
              />
            </div>
            <div className="form-group">
              <label>Instituição *</label>
              <select value={form.instituicao_id} onChange={onChange('instituicao_id')} required>
                <option value="">Selecione o hemocentro...</option>
                {instituicoes.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.nome}
                  </option>
                ))}
              </select>
              {instituicoes.length === 0 ? (
                <p style={{ fontSize: 12, color: '#8b1a2b', marginTop: 6 }}>
                  Nenhum hemocentro no banco. Reinicie a API (ela cria os padrão) ou rode: npx knex seed:run
                </p>
              ) : null}
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Senha de acesso {editId ? '(deixe em branco para manter)' : '*'}</label>
              <input
                type="password"
                value={form.senha}
                onChange={onChange('senha')}
                placeholder={editId ? '••••' : '1234'}
                required={!editId}
              />
            </div>
            <div className="form-group">
              <label>Nível de acesso *</label>
              <select value={form.nivel_acesso} onChange={onChange('nivel_acesso')} required>
                <option value="1">1 — Padrão</option>
                <option value="2">2 — Supervisor (bloqueios)</option>
              </select>
            </div>
          </div>

          <div className="form-actions">
            <button type="submit" className="btn btn-dark" disabled={loading}>
              {loading
                ? 'Salvando...'
                : editId
                  ? 'Salvar alterações'
                  : 'Cadastrar colaborador'}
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

      <h3 className="page-title" style={{ marginTop: 32, fontSize: 18 }}>
        Colaboradores no banco
      </h3>
      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Nome</th>
              <th>Matrícula</th>
              <th>Instituição</th>
              <th>Nível</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {lista.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center">
                  Nenhum colaborador cadastrado.
                </td>
              </tr>
            ) : (
              lista.map((f) => (
                <tr key={f.id} className={editId === f.id ? 'row-editing' : ''}>
                  <td>{f.id}</td>
                  <td>{f.nome}</td>
                  <td>{f.matricula}</td>
                  <td>{nomeInst(f.instituicao_id)}</td>
                  <td>{Number(f.nivel_acesso) >= 2 ? 'Supervisor' : 'Padrão'}</td>
                  <td className="td-actions">
                    <button
                      type="button"
                      className="btn-edit"
                      title="Editar"
                      onClick={() => iniciarEdicao(f)}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="btn-remover"
                      title="Remover"
                      onClick={() => remover(f.id)}
                    >
                      <span className="i i-block" />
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
