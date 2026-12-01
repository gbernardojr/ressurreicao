const express = require('express');
const fb = require('./database/firebird');
const config = require('./config');

const DIA_NOMES = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

const parseFirebirdTime = (timeValue) => {
  if (!timeValue) return null;
  if (typeof timeValue === 'object') {
    const h = String(timeValue.Hours != null ? timeValue.Hours : 0).padStart(2, '0');
    const m = String(timeValue.Minutes != null ? timeValue.Minutes : 0).padStart(2, '0');
    return `${h}:${m}`;
  }
  if (typeof timeValue === 'string') {
    if (timeValue.startsWith('/Date(')) {
      const match = timeValue.match(/\/Date\((-?\d+)\)\//);
      if (match) {
        const d = new Date(parseInt(match[1]));
        return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      }
    }
    const match = timeValue.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/);
    if (match) {
      return `${String(match[1]).padStart(2, '0')}:${String(match[2]).padStart(2, '0')}`;
    }
  }
  return String(timeValue);
};

const esc = (s) => String(s).replace(/'/g, "''");

const router = express.Router();

router.get('/', (req, res) => {
  res.send(html);
});

router.get('/api/schedule', async (req, res) => {
  try {
    const rows = await fb.query(`
      SELECT ID, DIA_SEMANA, HORA, ATIVO
      FROM CONFIG_SINCRONIZACAO
      ORDER BY DIA_SEMANA, HORA
    `);
    res.json(rows.map(r => ({
      id: r.ID,
      dia_semana: r.DIA_SEMANA,
      dia_nome: DIA_NOMES[r.DIA_SEMANA] || 'Desconhecido',
      hora: parseFirebirdTime(r.HORA),
      ativo: r.ATIVO === 'S'
    })));
  } catch (e) {
    if (e.message && e.message.includes('does not exist')) {
      return res.status(404).json({ error: 'Tabela CONFIG_SINCRONIZACAO não existe no Firebird. Execute criar_tabela_schedule.sql primeiro.' });
    }
    res.status(500).json({ error: e.message });
  }
});

router.post('/api/schedule', async (req, res) => {
  try {
    const { dia_semana, hora, ativo } = req.body;
    if (dia_semana == null || !hora) {
      return res.status(400).json({ error: 'dia_semana e hora são obrigatórios' });
    }
    const d = parseInt(dia_semana);
    if (d < 0 || d > 6) {
      return res.status(400).json({ error: 'dia_semana deve ser 0-6' });
    }
    if (!/^\d{1,2}:\d{2}$/.test(hora)) {
      return res.status(400).json({ error: 'hora deve estar no formato HH:MM' });
    }
    const sql = `INSERT INTO CONFIG_SINCRONIZACAO (DIA_SEMANA, HORA, ATIVO) VALUES (${d}, '${esc(hora)}:00', '${ativo !== false ? 'S' : 'N'}')`;
    await fb.executeNonQuery(sql);
    res.status(201).json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.put('/api/schedule/:id', async (req, res) => {
  try {
    const { dia_semana, hora, ativo } = req.body;
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: 'ID inválido' });
    if (dia_semana == null || !hora) {
      return res.status(400).json({ error: 'dia_semana e hora são obrigatórios' });
    }
    const d = parseInt(dia_semana);
    if (d < 0 || d > 6) return res.status(400).json({ error: 'dia_semana deve ser 0-6' });
    if (!/^\d{1,2}:\d{2}$/.test(hora)) return res.status(400).json({ error: 'hora deve estar no formato HH:MM' });
    const sql = `UPDATE CONFIG_SINCRONIZACAO SET DIA_SEMANA=${d}, HORA='${esc(hora)}:00', ATIVO='${ativo !== false ? 'S' : 'N'}' WHERE ID=${id}`;
    await fb.executeNonQuery(sql);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.delete('/api/schedule/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: 'ID inválido' });
    await fb.executeNonQuery(`DELETE FROM CONFIG_SINCRONIZACAO WHERE ID=${id}`);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

const start = (port) => {
  const app = express();
  app.use(express.json());
  app.use('/', router);
  app.listen(port, '127.0.0.1', () => {
    console.log(`🌐 Interface de agendamento: http://localhost:${port}`);
  });
};

module.exports = { start };

const devBanner = config.development
  ? '<div class="dev-banner">🚫 MODO DE DESENVOLVIMENTO — sincronização desativada</div>'
  : '';

const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Agendamento - Sincronização</title>
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,PD94bWwgdmVyc2lvbj0iMS4wIiBlbmNvZGluZz0iVVRGLTgiPz4KPHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciCiAgICAgd2lkdGg9IjM0NiIgaGVpZ2h0PSIzMjAiIHZpZXdCb3g9IjAgMCAzNDYgMzIwIj4KICA8dGl0bGU+w41jb25lIGRvIGFwbGljYXRpdm88L3RpdGxlPgogIDxkZXNjPkxvZ290aXBvIHZldG9yaXphZG8gZW0gYXp1bCBzb2JyZSBmdW5kbyB0cmFuc3BhcmVudGUuPC9kZXNjPgogIDxnIGZpbGw9IiMxNzE2NzMiIGZpbGwtcnVsZT0iZXZlbm9kZCI+CiAgICA8cGF0aCBkPSJNIDE2MyAyMjAgTCAxNjMgMjIxIEwgMTYxIDIyMyBMIDE2MSAyMjQgTCAxNTkgMjI2IEwgMTU5IDIyNyBMIDE1NyAyMjkgTCAxNTcgMjMwIEwgMTU0IDIzMyBMIDE1NCAyMzQgTCAxNTIgMjM2IEwgMTUyIDIzNyBMIDE0NiAyNDUgTCAxNDUgMjQ4IEwgMTQzIDI1MCBMIDE0MyAyNTEgTCAxMzkgMjU4IEwgMTM5IDI2MCBMIDEzNyAyNjMgTCAxMzcgMjY2IEwgMTM2IDI2NyBMIDEzNiAyNzAgTCAxMzUgMjcxIEwgMTM1IDI4MiBMIDEzNiAyODMgTCAxMzYgMjg2IEwgMTM3IDI4NyBMIDEzOSAyOTIgTCAxNDEgMjk0IEwgMTQxIDI5NSBMIDE0NyAzMDEgTCAxNDggMzAxIEwgMTU1IDMwNSBMIDE1OCAzMDUgTCAxNTkgMzA2IEwgMTY5IDMwNiBMIDE3MCAzMDUgTCAxNzMgMzA1IEwgMTc0IDMwNCBMIDE3OSAzMDIgTCAxODIgMjk5IEwgMTgzIDI5OSBMIDE4OCAyOTMgTCAxODggMjkyIEwgMTkxIDI4NyBMIDE5MSAyODQgTCAxOTIgMjgzIEwgMTkyIDI3MCBMIDE5MSAyNjkgTCAxOTEgMjY2IEwgMTkwIDI2NSBMIDE5MCAyNjIgTCAxODggMjU5IEwgMTg4IDI1NyBMIDE4NyAyNTYgTCAxODUgMjUxIEwgMTgzIDI0OSBMIDE4MyAyNDggTCAxODEgMjQ2IEwgMTgwIDI0MyBMIDE3NSAyMzcgTCAxNzUgMjM2IEwgMTczIDIzNCBMIDE3MyAyMzMgTCAxNzEgMjMxIEwgMTcxIDIzMCBMIDE2OSAyMjggTCAxNjkgMjI3IEwgMTY2IDIyNCBMIDE2NiAyMjMgTCAxNjQgMjIxIEwgMTY0IDIyMCBaIi8+XG4gICAgPHBhdGggZD0iTSAyMDQgMjEzIEwgMjA0IDIxNCBMIDIwMyAyMTUgTCAyMDMgMjIxIEwgMjAyIDIyMiBMIDIwMiAyMjggTCAyMDEgMjI5IEwgMjAxIDIzNiBMIDIwMCAyMzcgTCAyMDAgMjQ1IEwgMTk5IDI0NiBMIDE5OSAyNjAgTCAyMDAgMjYxIEwgMjAwIDI2NyBMIDIwMSAyNjggTCAyMDIgMjczIEwgMjAzIDI3NCBMIDIwNSAyNzkgTCAyMDcgMjgxIEwgMjA3IDI4MiBMIDIxMiAyODcgTCAyMTUgMjg4IEwgMjE3IDI5MCBMIDIxOSAyOTAgTCAyMjAgMjkxIEwgMjIyIDI5MSBMIDIyMyAyOTIgTCAyMzcgMjkyIEwgMjM4IDI5MSBMIDI0MCAyOTEgTCAyNDEgMjkwIEwgMjQ2IDI4OCBMIDI1MyAyODEgTCAyNTMgMjgwIEwgMjU1IDI3OCBMIDI1NSAyNzcgTCAyNTYgMjc2IEwgMjU2IDI3NCBMIDI1NyAyNzMgTCAyNTcgMjcwIEwgMjU4IDI2OSBMIDI1OCAyNTggTCAyNTcgMjU3IEwgMjU3IDI1NCBMIDI1NiAyNTMgTCAyNTQgMjQ4IEwgMjQ2IDIzOSBMIDI0NiAyMzggTCAyNDUgMjM4IEwgMjM3IDIzMSBMIDIzNCAyMzAgTCAyMjkgMjI2IEwgMjIwIDIyMiBMIDIxOCAyMjAgTCAyMTcgMjIwIEwgMjE2IDIxOSBMIDIwOSAyMTYgTCAyMDcgMjE0IFoiLz5cbiAgICA8cGF0aCBkPSJNIDEyNSAyMDcgTCAxMjQgMjA3IEwgMTE1IDIxMiBMIDExMyAyMTIgTCAxMTIgMjEzIEwgMTExIDIxMyBMIDExMCAyMTQgTCAxMDkgMjE0IEwgMTA4IDIxNSBMIDEwNyAyMTUgTCAxMDYgMjE2IEwgOTUgMjIxIEwgOTMgMjIzIEwgOTAgMjI0IEwgODggMjI2IEwgODcgMjI2IEwgODUgMjI4IEwgODQgMjI4IEwgNzQgMjM4IEwgNzQgMjM5IEwgNzIgMjQxIEwgNzIgMjQyIEwgNjkgMjQ3IEwgNjkgMjUwIEwgNjggMjUxIEwgNjggMjYyIEwgNjkgMjYzIEwgNjkgMjY2IEwgNzAgMjY3IEwgNzIgMjcyIEwgNzQgMjc0IEwgNzQgMjc1IEwgODIgMjgyIEwgODMgMjgyIEwgODQgMjgzIEwgODYgMjgzIEwgODcgMjg0IEwgODkgMjg0IEwgOTAgMjg1IEwgMTAzIDI4NSBMIDEwNCAyODQgTCAxMDYgMjg0IEwgMTA3IDI4MyBMIDExMiAyODEgTCAxMTQgMjc5IEwgMTE1IDI3OSBMIDExOSAyNzUgTCAxMTkgMjc0IEwgMTIxIDI3MiBMIDEyMSAyNzEgTCAxMjMgMjY4IEwgMTIzIDI2NiBMIDEyNSAyNjMgTCAxMjUgMjYxIEwgMTI2IDI2MCBMIDEyNiAyNTYgTCAxMjcgMjU1IEwgMTI3IDIyOCBMIDEyNiAyMjcgTCAxMjYgMjE1IEwgMTI1IDIxNCBaIi8+XG4gICAgPHBhdGggZD0iTSAyMzggMTg3IEwgMjM4IDE5MSBMIDIzOSAxOTIgTCAyMzkgMTk0IEwgMjQwIDE5NSBMIDI0MCAxOTcgTCAyNDEgMTk4IEwgMjQxIDIwMSBMIDI0MiAyMDIgTCAyNDIgMjA0IEwgMjQzIDIwNSBMIDI0MyAyMDcgTCAyNDQgMjA4IEwgMjQ0IDIxMSBMIDI0NSAyMTIgTCAyNDYgMjE3IEwgMjQ4IDIyMCBMIDI0OSAyMjUgTCAyNTAgMjI2IEwgMjUyIDIzMSBMIDI1NiAyMzYgTCAyNTYgMjM3IEwgMjY1IDI0NiBMIDI2NiAyNDYgTCAyNzAgMjQ5IEwgMjcyIDI0OSBMIDI3MyAyNTAgTCAyNzcgMjUwIEwgMjc4IDI1MSBMIDI4NiAyNTEgTCAyODcgMjUwIEwgMjkwIDI1MCBMIDI5MSAyNDkgTCAyOTMgMjQ5IEwgMjk0IDI0OCBMIDI5NSAyNDggTCAyOTcgMjQ2IEwgMjk4IDI0NiBMIDMwMCAyNDQgTCAzMDEgMjQ0IEwgMzA0IDI0MSBMIDMwNCAyNDAgTCAzMDcgMjM3IEwgMzA3IDIzNiBMIDMwOCAyMzUgTCAzMDggMjMzIEwgMzA5IDIzMiBMIDMwOSAyMzAgTCAzMTAgMjI5IEwgMzEwIDIxNiBMIDMwOSAyMTUgTCAzMDkgMjEzIEwgMzA4IDIxMiBMIDMwOCAyMTAgTCAzMDcgMjA5IEwgMzA3IDIwOCBMIDMwNSAyMDYgTCAzMDUgMjA1IEwgMjk5IDE5OSBMIDI5OCAxOTkgTCAyOTYgMTk3IEwgMjk1IDE5NyBMIDI4OCAxOTMgTCAyODYgMTkzIEwgMjgzIDE5MSBMIDI4MCAxOTEgTCAyNzkgMTkwIEwgMjc0IDE5MCBMIDI3MyAxODkgTCAyNjYgMTg5IEwgMjY1IDE4OCBMIDI1MiAxODggTCAyNTEgMTg3IEwgMjQwIDE4NyBMIDIzOSAxODYgWiIvPlxuICAgIDxwYXRoIGQ9Ik0gOTggMTc2IEwgNjMgMTc2IEwgNjIgMTc3IEwgNTQgMTc3IEwgNTMgMTc4IEwgNTAgMTc4IEwgNDkgMTc5IEwgNDYgMTc5IEwgNDUgMTgwIEwgNDQgMTgwIEwgNDMgMTgxIEwgNDEgMTgxIEwgMzcgMTg0IEwgMzQgMTg1IEwgMjggMTkxIEwgMjggMTkyIEwgMjQgMTk5IEwgMjQgMjAyIEwgMjMgMjAzIEwgMjMgMjE0IEwgMjQgMjE1IEwgMjQgMjE4IEwgMjUgMjE5IEwgMjcgMjI0IEwgMjkgMjI2IEwgMjkgMjI3IEwgMzMgMjMxIEwgMzQgMjMxIEwgMzYgMjMzIEwgMzcgMjMzIEwgNDIgMjM2IEwgNDUgMjM2IEwgNDYgMjM3IEwgNTcgMjM3IEwgNTggMjM2IEwgNjMgMjM1IEwgNjcgMjMyIEwgNjggMjMyIEwgNzAgMjMwIEwgNzEgMjMwIEwgNzYgMjI1IEwgNzYgMjI0IEwgODAgMjIwIEwgODEgMjE3IEwgODMgMjE1IEwgODMgMjE0IEwgODcgMjA3IEwgODcgMjA1IEwgOTAgMjAwIEwgOTAgMTk4IEwgOTIgMTk1IEwgOTIgMTkzIEwgOTQgMTkwIEwgOTQgMTg4IEwgOTYgMTg1IEwgOTcgMTgwIEwgOTkgMTc3IFoiLz5cbiAgICA8cGF0aCBkPSJNIDI0NiAxNTIgTCAyNDYgMTU0IEwgMjQ3IDE1NCBMIDI1MSAxNTggTCAyNTIgMTU4IEwgMjYwIDE2NSBMIDI2MSAxNjUgTCAyNjkgMTcyIEwgMjcwIDE3MiBMIDI3NSAxNzYgTCAyNzggMTc3IEwgMjgwIDE3OSBMIDI4MSAxNzkgTCAyODYgMTgyIEwgMjg4IDE4MiBMIDI4OSAxODMgTCAyOTIgMTgzIEwgMjkzIDE4NCBMIDI5NiAxODQgTCAyOTcgMTg1IEwgMzA3IDE4NSBMIDMwOCAxODQgTCAzMTEgMTg0IEwgMzEyIDE4MyBMIDMxOSAxODAgTCAzMjUgMTc0IEwgMzI1IDE3MyBMIDMyNyAxNzEgTCAzMjcgMTcwIEwgMzMwIDE2NSBMIDMzMCAxNjIgTCAzMzEgMTYxIEwgMzMxIDE1MSBMIDMzMCAxNTAgTCAzMzAgMTQ4IEwgMzI5IDE0NyBMIDMyOSAxNDUgTCAzMjggMTQ0IEwgMzI3IDE0MSBMIDMyMSAxMzQgTCAzMjAgMTM0IEwgMzE4IDEzMiBMIDMxNyAxMzIgTCAzMTIgMTI5IEwgMzEwIDEyOSBMIDMwOSAxMjggTCAyOTQgMTI4IEwgMjkzIDEyOSBMIDI4OSAxMjkgTCAyODggMTMwIEwgMjgzIDEzMSBMIDI4MiAxMzIgTCAyODEgMTMyIEwgMjgwIDEzMyBMIDI3OSAxMzMgTCAyNzggMTM0IEwgMjY3IDEzOSBMIDI2NSAxNDEgTCAyNjIgMTQyIEwgMjYwIDE0NCBMIDI1NyAxNDUgTCAyNTUgMTQ3IEwgMjUyIDE0OCBMIDI1MCAxNTAgTCAyNDkgMTUwIEwgMjQ3IDE1MiBaIi8+XG4gICAgPHBhdGggZD0iTSAxNjUgMTEyIEwgMTY0IDExMyBMIDE2MCAxMTMgTCAxNTkgMTE0IEwgMTU0IDExNSBMIDE0OCAxMTggTCAxNDYgMTIwIEwgMTQ1IDEyMCBMIDEzNyAxMjggTCAxMzcgMTI5IEwgMTMzIDEzNCBMIDEzMiAxMzggTCAxMzAgMTQxIEwgMTI5IDE0OSBMIDEyOCAxNTAgTCAxMjggMTYxIEwgMTI5IDE2MiBMIDEyOSAxNjYgTCAxMzAgMTY3IEwgMTMxIDE3MiBMIDEzNCAxNzggTCAxNDIgMTg4IEwgMTQzIDE4OCBMIDE0NyAxOTIgTCAxNTUgMTk2IEwgMTU3IDE5NiBMIDE2MSAxOTggTCAxNjcgMTk4IEwgMTY4IDE5OSBMIDE3MiAxOTkgTCAxNzMgMTk4IEwgMTc5IDE5OCBMIDE4MCAxOTcgTCAxODUgMTk2IEwgMTkzIDE5MiBMIDIwMCAxODYgTCAyMDAgMTg1IEwgMjA2IDE3OCBMIDIwOSAxNzIgTCAyMTAgMTY2IEwgMjExIDE2NSBMIDIxMSAxNjEgTCAyMTIgMTYwIEwgMjEyIDE1MSBMIDIxMSAxNTAgTCAyMTEgMTQ1IEwgMjEwIDE0NCBMIDIwOSAxMzkgTCAyMDUgMTMxIEwgMTk2IDEyMSBMIDE5NSAxMjEgTCAxOTAgMTE3IEwgMTg2IDExNSBMIDE4MSAxMTQgTCAxODAgMTEzIEwgMTc2IDExMyBMIDE3NSAxMTIgWiIvPlxuICAgIDxwYXRoIGQ9Ik0gMTUgMTMyIEwgMTUgMTQxIEwgMTYgMTQyIEwgMTYgMTQ1IEwgMTcgMTQ2IEwgMTkgMTUxIEwgMjEgMTUzIEwgMjEgMTU0IEwgMjYgMTU5IEwgMjcgMTU5IEwgMjkgMTYxIEwgMzAgMTYxIEwgMzMgMTYzIEwgMzUgMTYzIEwgMzYgMTY0IEwgMzkgMTY0IEwgNDAgMTY1IEwgNDkgMTY1IEwgNTAgMTY0IEwgNTYgMTY0IEwgNTcgMTYzIEwgNTkgMTYzIEwgNjAgMTYyIEwgNjMgMTYyIEwgNjQgMTYxIEwgNjUgMTYxIEwgNjYgMTYwIEwgNjcgMTYwIEwgNjggMTU5IEwgODEgMTUzIEwgODMgMTUxIEwgODggMTQ5IEwgOTAgMTQ3IEwgOTcgMTQ0IEwgMTAxIDE0MSBMIDEwMCAxNDAgTCA5OSAxNDAgTCA5NCAxMzUgTCA5MyAxMzUgTCA4MiAxMjUgTCA4MSAxMjUgTCA3OCAxMjIgTCA3NyAxMjIgTCA3NCAxMTkgTCA3MyAxMTkgTCA2OCAxMTUgTCA2NSAxMTQgTCA2MyAxMTIgTCA2MSAxMTIgTCA1OCAxMTAgTCA1NiAxMTAgTCA1NSAxMDkgTCA1MiAxMDkgTCA1MSAxMDggTCAzNyAxMDggTCAzNiAxMDkgTCAzNCAxMDkgTCAzMyAxMTAgTCAyOCAxMTIgTCAyMyAxMTYgTCAyMyAxMTcgTCAxOCAxMjMgTCAxOCAxMjQgTCAxNyAxMjUgTCAxNyAxMjcgTCAxNiAxMjggTCAxNiAxMzEgWiIvPlxuICAgIDxwYXRoIGQ9Ik0gMzEwIDgwIEwgMzA4IDc4IEwgMzA4IDc3IEwgMzAxIDcwIEwgMzAwIDcwIEwgMjkzIDY2IEwgMjkwIDY2IEwgMjg5IDY1IEwgMjgwIDY1IEwgMjc5IDY2IEwgMjc2IDY2IEwgMjc1IDY3IEwgMjczIDY3IEwgMjcyIDY4IEwgMjY5IDY5IEwgMjY3IDcxIEwgMjY2IDcxIEwgMjYzIDc0IEwgMjYyIDc0IEwgMjU1IDgxIEwgMjU1IDgyIEwgMjUzIDg0IEwgMjUzIDg1IEwgMjUwIDg4IEwgMjQ4IDkzIEwgMjQ2IDk1IEwgMjQ2IDk2IEwgMjQzIDEwMCBMIDI0MSAxMDUgTCAyMzkgMTA3IEwgMjM2IDExNCBMIDIzMyAxMTggTCAyMzYgMTIwIEwgMjQyIDEyMCBMIDI0MyAxMjEgTCAyNDkgMTIxIEwgMjUwIDEyMiBMIDI1NiAxMjIgTCAyNTcgMTIzIEwgMjYzIDEyMyBMIDI2NCAxMjQgTCAyODMgMTI0IEwgMjg0IDEyMyBMIDI4OCAxMjMgTCAyODkgMTIyIEwgMjk0IDEyMSBMIDI5NSAxMjAgTCAzMDAgMTE4IEwgMzAyIDExNiBMIDMwMyAxMTYgTCAzMDYgMTEzIEwgMzA2IDExMiBMIDMxMCAxMDcgTCAzMTAgMTA1IEwgMzExIDEwNCBMIDMxMSAxMDIgTCAzMTIgMTAxIEwgMzEyIDk3IEwgMzEzIDk2IEwgMzEzIDkxIEwgMzEyIDkwIEwgMzEyIDg2IEwgMzExIDg1IFoiLz5cbiAgICA8cGF0aCBkPSJNIDY1IDQxIEwgNjAgNDYgTCA2MCA0NyBMIDU4IDQ5IEwgNTggNTAgTCA1NiA1MyBMIDU2IDU1IEwgNTUgNTYgTCA1NSA1OSBMIDU0IDYwIEwgNTQgNjggTCA1NSA2OSBMIDU1IDczIEwgNTYgNzQgTCA1OSA4MSBMIDY5IDkxIEwgNzAgOTEgTCA3NSA5NSBMIDc2IDk1IEwgNzcgOTYgTCA3OSA5NiBMIDg2IDEwMCBMIDkxIDEwMSBMIDk0IDEwMyBMIDk2IDEwMyBMIDk3IDEwNCBMIDk5IDEwNCBMIDEwMCAxMDUgTCAxMDIgMTA1IEwgMTAzIDEwNiBMIDEwNSAxMDYgTCAxMDYgMTA3IEwgMTA4IDEwNyBMIDEwOSAxMDggTCAxMTEgMTA4IEwgMTEyIDEwOSBMIDExNCAxMDkgTCAxMTUgMTEwIEwgMTE2IDExMCBMIDExNyAxMDkgTCAxMTcgMTA0IEwgMTE2IDEwMyBMIDExNiA3OSBMIDExNSA3OCBMIDExNSA3MCBMIDExNCA2OSBMIDExNCA2NSBMIDExMyA2NCBMIDExMyA2MSBMIDExMiA2MCBMIDExMiA1OCBMIDExMSA1NyBMIDEwOCA1MCBMIDEwNiA0OCBMIDEwNiA0NyBMIDEwMCA0MSBMIDk5IDQxIEwgOTcgMzkgTCA5NiAzOSBMIDk1IDM4IEwgOTMgMzggTCA5MiAzNyBMIDkwIDM3IEwgODkgMzYgTCA3NyAzNiBMIDc2IDM3IEwgNzMgMzcgTCA3MiAzOCBMIDcwIDM4IEwgNjggNDAgWiIvPlxuICAgIDxwYXRoIGQ9Ik0gMjQ1IDIyIEwgMjQ0IDIyIEwgMjM5IDE5IEwgMjM3IDE5IEwgMjM2IDE4IEwgMjIzIDE4IEwgMjIyIDE5IEwgMjIwIDE5IEwgMjE5IDIwIEwgMjE0IDIyIEwgMjEyIDI0IEwgMjExIDI0IEwgMjA3IDI4IEwgMjA3IDI5IEwgMjA1IDMxIEwgMjA1IDMyIEwgMjAyIDM3IEwgMjAyIDM5IEwgMjAxIDQwIEwgMjAxIDQyIEwgMjAwIDQzIEwgMjAwIDQ2IEwgMTk5IDQ3IEwgMTk5IDczIEwgMjAwIDc0IEwgMjAwIDgzIEwgMjAxIDg0IEwgMjAxIDkzIEwgMjAyIDk0IEwgMjAyIDk2IEwgMjA0IDk2IEwgMjA1IDk1IEwgMjA2IDk1IEwgMjA3IDk0IEwgMjA4IDk0IEwgMjA5IDkzIEwgMjEwIDkzIEwgMjExIDkyIEwgMjIyIDg3IEwgMjI0IDg1IEwgMjMzIDgxIEwgMjM1IDc5IEwgMjM4IDc4IEwgMjQxIDc1IEwgMjQyIDc1IEwgMjUyIDY1IEwgMjUyIDY0IEwgMjU0IDYyIEwgMjU0IDYxIEwgMjU2IDU4IEwgMjU2IDU2IEwgMjU3IDU1IEwgMjU3IDUyIEwgMjU4IDUxIEwgMjU4IDQyIEwgMjU3IDQxIEwgMjU3IDM4IEwgMjU1IDM1IEwgMjU1IDMzIEwgMjUzIDMxIEwgMjUzIDMwIEwgMjQ5IDI2IEwgMjQ5IDI1IEwgMjQ4IDI1IFoiLz5cbiAgICA8cGF0aCBkPSJNIDE0OSA5IEwgMTQ4IDEwIEwgMTQ2IDEwIEwgMTQ1IDExIEwgMTQwIDEzIEwgMTM3IDE2IEwgMTM2IDE2IEwgMTMxIDIyIEwgMTMxIDIzIEwgMTI5IDI2IEwgMTI5IDI4IEwgMTI4IDI5IEwgMTI4IDMyIEwgMTI3IDMzIEwgMTI3IDQyIEwgMTI4IDQzIEwgMTI4IDQ3IEwgMTI5IDQ4IEwgMTI5IDUxIEwgMTMwIDUyIEwgMTMwIDU0IEwgMTMxIDU1IEwgMTM0IDYyIEwgMTM2IDY0IEwgMTM2IDY1IEwgMTM4IDY3IEwgMTM5IDcwIEwgMTQyIDczIEwgMTQyIDc0IEwgMTQ0IDc2IEwgMTQ0IDc3IEwgMTQ3IDgwIEwgMTQ3IDgxIEwgMTUwIDg0IEwgMTUwIDg1IEwgMTUzIDg4IEwgMTUzIDg5IEwgMTU2IDkyIEwgMTU2IDkzIEwgMTU3IDk0IEwgMTU4IDk0IEwgMTYxIDkwIEwgMTYxIDg5IEwgMTYzIDg3IEwgMTYzIDg2IEwgMTY1IDg0IEwgMTY1IDgzIEwgMTY3IDgxIEwgMTY3IDgwIEwgMTcwIDc2IEwgMTcxIDczIEwgMTc1IDY4IEwgMTc1IDY3IEwgMTgxIDU2IEwgMTgxIDU0IEwgMTgyIDUzIEwgMTgyIDUxIEwgMTgzIDUwIEwgMTgzIDQ3IEwgMTg0IDQ2IEwgMTg0IDMxIEwgMTgzIDMwIEwgMTgzIDI4IEwgMTgyIDI3IEwgMTgwIDIyIEwgMTc4IDIwIEwgMTc4IDE5IEwgMTc0IDE1IEwgMTczIDE1IEwgMTcxIDEzIEwgMTcwIDEzIEwgMTY1IDEwIEwgMTYyIDEwIEwgMTYxIDkgWiIvPlxuICAgIAogIDwvZz4KPC9zdmc+Cg==">
<style>
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f5f5f5; color: #333; padding: 20px; }
.container { max-width: 800px; margin: 0 auto; }
h1 { font-size: 1.5rem; margin-bottom: 8px; color: #1a1a2e; }
.subtitle { color: #666; margin-bottom: 24px; font-size: 0.9rem; }
.card { background: #fff; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,.1); padding: 20px; margin-bottom: 20px; }
.card h2 { font-size: 1.1rem; margin-bottom: 16px; color: #1a1a2e; }
.form-row { display: flex; gap: 12px; align-items: flex-end; flex-wrap: wrap; }
.form-group { display: flex; flex-direction: column; gap: 4px; }
.form-group label { font-size: .8rem; color: #666; font-weight: 600; }
.form-group select, .form-group input { padding: 8px 12px; border: 1px solid #ddd; border-radius: 6px; font-size: .9rem; }
.form-group select:focus, .form-group input:focus { outline: none; border-color: #4a6cf7; }
.btn { padding: 8px 16px; border: none; border-radius: 6px; font-size: .9rem; cursor: pointer; font-weight: 600; }
.btn-primary { background: #4a6cf7; color: #fff; }
.btn-primary:hover { background: #3b5de7; }
.btn-danger { background: #e74c3c; color: #fff; }
.btn-danger:hover { background: #c0392b; }
.btn-sm { padding: 4px 10px; font-size: .8rem; }
table { width: 100%; border-collapse: collapse; }
th { text-align: left; padding: 10px 8px; font-size: .8rem; color: #666; border-bottom: 2px solid #eee; font-weight: 600; }
td { padding: 10px 8px; border-bottom: 1px solid #f0f0f0; font-size: .9rem; }
td.actions { white-space: nowrap; }
.badge { display: inline-block; padding: 2px 8px; border-radius: 10px; font-size: .75rem; font-weight: 600; }
.badge-active { background: #e8f5e9; color: #2e7d32; }
.badge-inactive { background: #fbe9e7; color: #c62828; }
.empty { text-align: center; padding: 40px 20px; color: #999; }
.dev-banner { background: #fff3cd; color: #856404; border: 1px solid #ffe08a; border-radius: 6px; padding: 12px 16px; margin-bottom: 20px; font-size: .9rem; font-weight: 600; }
.error-msg { background: #fbe9e7; color: #c62828; padding: 10px 16px; border-radius: 6px; margin-bottom: 16px; font-size: .9rem; }
.success-msg { background: #e8f5e9; color: #2e7d32; padding: 10px 16px; border-radius: 6px; margin-bottom: 16px; font-size: .9rem; }
.inline-edit { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
.inline-edit select, .inline-edit input[type=time] { padding: 4px 8px; border: 1px solid #ddd; border-radius: 4px; font-size: .85rem; }
.inline-edit .btn { padding: 4px 10px; font-size: .8rem; }
@media (max-width: 600px) {
  .form-row { flex-direction: column; }
  table { font-size: .85rem; }
  th:nth-child(2), td:nth-child(2) { display: none; }
}
</style>
</head>
<body>
<div class="container">
  ${devBanner}
  <h1>Agendamento da Sincronização</h1>
  <p class="subtitle">Configure os dias e horários para sincronização Firebird &rarr; Supabase</p>

  <div id="messages"></div>

  <div class="card">
    <h2>Novo Horário</h2>
    <div class="form-row">
      <div class="form-group">
        <label for="newDay">Dia da Semana</label>
        <select id="newDay">
          <option value="0">Domingo</option>
          <option value="1" selected>Segunda</option>
          <option value="2">Terça</option>
          <option value="3">Quarta</option>
          <option value="4">Quinta</option>
          <option value="5">Sexta</option>
          <option value="6">Sábado</option>
        </select>
      </div>
      <div class="form-group">
        <label for="newTime">Horário</label>
        <input type="time" id="newTime" value="08:00">
      </div>
      <div class="form-group">
        <label for="newActive">Ativo</label>
        <select id="newActive" style="width:80px">
          <option value="1">Sim</option>
          <option value="0">Não</option>
        </select>
      </div>
      <button class="btn btn-primary" onclick="addSchedule()">Adicionar</button>
    </div>
  </div>

  <div class="card">
    <h2>Horários Cadastrados</h2>
    <table>
      <thead>
        <tr>
          <th>Dia</th>
          <th>Horário</th>
          <th>Ativo</th>
          <th style="width:120px">Ações</th>
        </tr>
      </thead>
      <tbody id="scheduleBody">
      </tbody>
    </table>
    <div id="emptyState" class="empty" style="display:none">
      Nenhum horário cadastrado.
    </div>
  </div>
</div>

<script>
const DIA_NOMES = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
let editingId = null;

const msg = (text, type) => {
  const el = document.getElementById('messages');
  el.innerHTML = '<div class="' + type + '-msg">' + text + '</div>';
  setTimeout(() => el.innerHTML = '', 5000);
};

const load = async () => {
  try {
    const r = await fetch('/api/schedule');
    if (r.status === 404) {
      document.getElementById('scheduleBody').innerHTML = '';
      document.getElementById('emptyState').style.display = '';
      document.getElementById('emptyState').textContent = 'Tabela CONFIG_SINCRONIZACAO não existe. Execute criar_tabela_schedule.sql primeiro.';
      return;
    }
    if (!r.ok) throw new Error(await r.text());
    const data = await r.json();
    const tbody = document.getElementById('scheduleBody');
    const empty = document.getElementById('emptyState');
    if (!data.length) {
      tbody.innerHTML = '';
      empty.style.display = '';
      return;
    }
    empty.style.display = 'none';
    tbody.innerHTML = data.map(item => {
      if (editingId === item.id) {
        return '<tr><td colspan="4"><div class="inline-edit">' +
          '<select id="editDay">' + DIA_NOMES.map((n, i) => '<option value="' + i + '"' + (i === item.dia_semana ? ' selected' : '') + '>' + n + '</option>').join('') + '</select>' +
          '<input type="time" id="editTime" value="' + item.hora + '">' +
          '<select id="editActive"><option value="1"' + (item.ativo ? ' selected' : '') + '>Sim</option><option value="0"' + (!item.ativo ? ' selected' : '') + '>Não</option></select>' +
          '<button class="btn btn-primary btn-sm" onclick="saveEdit(' + item.id + ')">Salvar</button>' +
          '<button class="btn btn-sm" onclick="cancelEdit()">Cancelar</button>' +
          '</div></td></tr>';
      }
      return '<tr>' +
        '<td>' + item.dia_nome + '</td>' +
        '<td>' + item.hora + '</td>' +
        '<td><span class="badge ' + (item.ativo ? 'badge-active' : 'badge-inactive') + '">' + (item.ativo ? 'Ativo' : 'Inativo') + '</span></td>' +
        '<td class="actions">' +
        '<button class="btn btn-primary btn-sm" onclick="editSchedule(' + item.id + ')">Editar</button> ' +
        '<button class="btn btn-danger btn-sm" onclick="deleteSchedule(' + item.id + ')">Excluir</button>' +
        '</td></tr>';
    }).join('');
  } catch (e) {
    msg('Erro ao carregar: ' + e.message, 'error');
  }
};

const addSchedule = async () => {
  const dia_semana = parseInt(document.getElementById('newDay').value);
  const hora = document.getElementById('newTime').value;
  const ativo = document.getElementById('newActive').value === '1';
  try {
    const r = await fetch('/api/schedule', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dia_semana, hora, ativo })
    });
    if (!r.ok) {
      const err = await r.json();
      throw new Error(err.error || 'Erro ao adicionar');
    }
    msg('Horário adicionado com sucesso!', 'success');
    load();
  } catch (e) {
    msg('Erro: ' + e.message, 'error');
  }
};

const editSchedule = (id) => {
  editingId = id;
  load();
};

const cancelEdit = () => {
  editingId = null;
  load();
};

const saveEdit = async (id) => {
  const dia_semana = parseInt(document.getElementById('editDay').value);
  const hora = document.getElementById('editTime').value;
  const ativo = document.getElementById('editActive').value === '1';
  try {
    const r = await fetch('/api/schedule/' + id, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dia_semana, hora, ativo })
    });
    if (!r.ok) {
      const err = await r.json();
      throw new Error(err.error || 'Erro ao editar');
    }
    editingId = null;
    msg('Horário atualizado!', 'success');
    load();
  } catch (e) {
    msg('Erro: ' + e.message, 'error');
  }
};

const deleteSchedule = async (id) => {
  if (!confirm('Excluir este horário?')) return;
  try {
    const r = await fetch('/api/schedule/' + id, { method: 'DELETE' });
    if (!r.ok) throw new Error('Erro ao excluir');
    msg('Horário excluído!', 'success');
    load();
  } catch (e) {
    msg('Erro: ' + e.message, 'error');
  }
};

load();
</script>
</body>
</html>`;
