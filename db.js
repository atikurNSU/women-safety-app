/* Moves the app's data between the page and the tables in schema.sql. */
module.exports = {
  port: 3003,
  page: 'safety.js',
  tables: ['alert_log', 'contacts', 'status'],   // emptied in this order before each save
  load(all) {
    const [t] = all('SELECT * FROM status');
    return {
      people: all('SELECT * FROM contacts ORDER BY rowid').map(p => ({ id: p.id, name: p.name, rel: p.relation, tel: p.phone })),
      text: t.message, share: !!t.sharing, alert: t.alert_time ? { at: t.alert_time, why: t.alert_reason } : null, due: t.check_in_due,
      log: all('SELECT * FROM alert_log ORDER BY id').map(l => ({ day: l.day, at: l.time, why: l.reason, n: l.contacts }))
    };
  },
  store(add, s) {
    s.people.forEach(p => add('contacts', { id: p.id, name: p.name, relation: p.rel, phone: p.tel }));
    add('status', { id: 1, message: s.text, sharing: s.share, alert_time: s.alert?.at, alert_reason: s.alert?.why, check_in_due: s.due });
    s.log.forEach(l => add('alert_log', { day: l.day, time: l.at, reason: l.why, contacts: l.n }));
  }
};
