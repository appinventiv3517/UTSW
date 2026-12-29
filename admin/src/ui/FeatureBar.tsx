/* ---------- Feature publishing bar ----------
   On each feature's page (Layout, Campaigns, Emergency alerts, Quick links, Featured cards, Audience segments),
   a slim bar moves several of that feature's items at once:
   - Deploy drafts to demo        (saved draft → new version on demo)
   - Publish demo to production   (the version on demo → production)
   - Publish drafts directly      (saved draft → new version on demo and production, skipping the demo check)
   Each batch opens a list of the items it can move, all ticked; untick any to leave them out.
   Only what the signed-in role may do is offered; the rest is named in a note. */
/* EXTRA_GLYPHS: edit_note science public rocket_launch bolt view_agenda campaign warning apps library_books groups description info */
import { useState, useSyncExternalStore } from 'react';
import { Btn, Icon } from './kit';
import { confirmDialog, toast } from './overlays';
import { ConfigService, CONFIG_TYPES, DB } from '../services/services';
import { Session } from '../app/session';
import { Pending, Router, Unsaved, useDb } from '../app/router';
import { canAct, type Action } from '../app/permissions';
import { fmtDateTime, plural } from '../app/util';
import type { ConfigRecord, ConfigType } from '../app/types';

const FB_ICONS: Partial<Record<ConfigType, string>> = { homeLayout: 'view_agenda', campaign: 'campaign', alert: 'warning', quickLink: 'apps', featuredCard: 'library_books', announcement: 'feed', segment: 'groups' };
type Kind = 'demo' | 'prod' | 'direct';
const T = {
  demo: { title: 'Deploy drafts to demo', verb: 'Deploy', lede: 'Each saved draft becomes a new version on demo, for checking on test devices. Production doesn’t change.', confirm: 'Deploy to demo', busy: 'Deploying', done: 'to demo' },
  prod: { title: 'Publish demo to production', verb: 'Publish', lede: 'Each item publishes the version that is on demo now. What patients see in the app changes.', confirm: 'Publish to production', busy: 'Publishing', done: 'to production' },
  direct: { title: 'Publish drafts directly to production', verb: 'Publish', lede: 'Each saved draft goes straight to production as a new version, skipping the check on demo. Use it for urgent or trivial changes.', confirm: 'Publish directly', busy: 'Publishing', done: 'directly to production' }
};

/* The tick list inside the confirm dialog; ticked ids are kept in a Set the caller reads */
function PickList({ list, kind, picked, unsaved }: { list: ConfigRecord[]; kind: Kind | 'discard'; picked: Set<string>; unsaved?: string }) {
  const [, bump] = useState(0);
  return (
    <ul className="hub-confirm fb-pick">{list.map(r => (
      <li key={r.id}><label className="checkbox fb-row" htmlFor={`pick-${r.id}`}>
        <input type="checkbox" id={`pick-${r.id}`} data-pick={r.id} checked={picked.has(r.id)} onChange={e => { e.target.checked ? picked.add(r.id) : picked.delete(r.id); bump(n => n + 1); }} />
        <Icon name={FB_ICONS[r.type] || 'description'} size={20} /><span><b>{r.name}</b> <span className="muted">{kind === 'prod' ? `v${r.demo} on demo` : r.id === unsaved ? 'your changes on this page' : kind === 'discard' ? (r.demo || r.production ? `draft saved ${fmtDateTime(r.draft!.updatedAt)} · goes back to ${r.demo && r.demo !== r.production ? `demo v${r.demo}` : `production v${r.production}`}` : `${r.offProduction ? 'rolled back from production' : 'never published'} · deleted entirely`) : `draft saved ${fmtDateTime(r.draft!.updatedAt)}`}</span></span></label></li>))}
    </ul>
  );
}

export function FeatureBar({ types, direct = true, discard = true }: { types: ConfigType[]; direct?: boolean; discard?: boolean }) {
  useDb();
  const [busy, setBusy] = useState<Kind | 'discard' | null>(null);
  const role = Session.role()!;
  const pending = useSyncExternalStore(Pending.subscribe, () => Pending.now);
  const may = (r: ConfigRecord, a: Action) => canAct(role, CONFIG_TYPES[r.type].area, a);
  const read = () => {
    const recs = types.flatMap(t => ConfigService.peekAll(t));
    const st = { drafts: recs.filter(r => r.draft), demo: recs.filter(r => r.demo && r.demo !== r.production), live: recs.filter(r => r.production) };
    const lists: Record<Kind, ConfigRecord[]> = { demo: st.drafts.filter(r => may(r, 'deployDemo')), prod: st.demo.filter(r => may(r, 'publish')), direct: st.drafts.filter(r => may(r, 'publish')) };
    return { st, lists };
  };
  const { st, lists } = read();
  /* Unsaved edits on this page (a module turned off) count too: the button saves them as a draft first */
  const mine = pending && (types as string[]).includes(pending.type) ? pending : null;
  const area = mine ? CONFIG_TYPES[mine.type as ConfigType].area : null;
  const canPending = (a: Action) => !!(mine && area && canAct(role, area, a));
  const go = async (kind: Kind) => {
    /* Unsaved changes on this page join the list; they're saved only once the batch is confirmed */
    const withPending = kind !== 'prod' && !!mine && canPending(kind === 'demo' ? 'deployDemo' : 'publish');
    if (!withPending && (Unsaved.on || mine)) { toast('Save or discard your changes first. Batches use saved drafts only.', { kind: 'error', ms: 7000 }); return; }
    const t = T[kind];
    let list = read().lists[kind];
    if (withPending && mine && !list.some(r => r.id === mine.id)) { const r = ConfigService.peek(mine.id); if (r) list = [r, ...list]; }
    if (!list.length) return;
    const needComment = kind !== 'demo' && !!DB.db.settings.requirePublishComment;
    const picked = new Set(list.map(r => r.id));
    const c = await confirmDialog({
      title: withPending && list.length === 1 ? `${kind === 'demo' ? 'Deploy your changes to demo' : 'Publish your changes directly to production'}?` : `${t.title}?`, wide: true,
      body: <>{kind === 'direct' && <div className="warn-box"><Icon name="bolt" size={20} /><p>This skips demo: the drafts aren’t checked on test devices before patients see them.</p></div>}
        <p>{withPending && list.length === 1 ? (kind === 'demo' ? 'Your changes become a new version on demo, for checking on test devices. Production doesn’t change.' : 'Your changes go straight to production as a new version, skipping the check on demo.') : `${t.lede} Untick any you want to leave out.`}</p><PickList list={list} kind={kind} picked={picked} unsaved={withPending ? mine!.id : undefined} /></>,
      confirmLabel: t.confirm, variant: kind === 'direct' ? 'danger' : 'primary',
      comment: { label: 'Comment', required: needComment, hint: needComment ? 'Required by Administrative settings. Added to each item’s history.' : 'Optional. Added to each item’s history.' }
    });
    if (!c.ok) return;
    const chosen = list.filter(r => picked.has(r.id));
    if (!chosen.length) { toast('Nothing was selected, so nothing changed.'); return; }
    setBusy(kind);
    if (withPending && mine && picked.has(mine.id) && !(await mine.save())) { setBusy(null); return; }
    let done = 0; const failed: string[] = [];
    for (const r of chosen) {
      try { await (kind === 'demo' ? ConfigService.deployToDemo(r.id, c.comment) : kind === 'prod' ? ConfigService.publish(r.id, c.comment) : ConfigService.publishDirect(r.id, c.comment)); done++; }
      catch (err) { failed.push(`${r.name}: ${(err as Error).message}`); }
    }
    setBusy(null);
    Router.clearGuard();
    toast(`${t.verb === 'Deploy' ? 'Deployed' : 'Published'} ${plural(done, 'item')} ${t.done}.${failed.length ? ` ${failed.length} didn’t: ${failed.join('; ')}` : ''}`, { kind: failed.length ? 'error' : 'success', ms: failed.length ? 9000 : 5000 });
    Router.refresh();
    setTimeout(() => document.getElementById('hub-pub-h')?.focus(), 60);
  };
  /* Discard drafts: every draft in this listing at once. A published item goes back to its version on demo or production;
     a never-published item has nothing to go back to, so it's deleted entirely. */
  const discardable = st.drafts.filter(r => may(r, 'saveDraft'));
  const noun = (n: number) => { const l = (CONFIG_TYPES[types[0]].label || 'item').toLowerCase(); return types.length === 1 ? plural(n, l) : plural(n, 'item'); };
  const discardAll = async () => {
    if (Unsaved.on || mine) { toast('Save or discard your changes on this page first.', { kind: 'error', ms: 7000 }); return; }
    const list = read().st.drafts.filter(r => may(r, 'saveDraft'));
    if (!list.length) return;
    const fresh = list.filter(r => !r.demo && !r.production).length;
    const picked = new Set(list.map(r => r.id));
    const c = await confirmDialog({
      title: `Discard ${plural(list.length, 'draft')}?`, wide: true,
      body: <><p>You’re discarding the drafts of {noun(list.length)}. Ones on demo or production go back to that version; demo and production don’t change. Untick any you want to keep.</p>
        {fresh > 0 && <div className="warn-box"><Icon name="delete" size={20} /><p>{fresh === list.length ? (fresh === 1 ? 'It isn’t' : 'They aren’t') : `${fresh} of them ${fresh === 1 ? 'isn’t' : 'aren’t'}`} on demo or production, so {fresh === 1 ? 'it’s' : 'they’re'} deleted entirely.</p></div>}
        <PickList list={list} kind="discard" picked={picked} /></>,
      confirmLabel: `Discard ${plural(list.length, 'draft')}`, variant: 'danger'
    });
    if (!c.ok) return;
    const chosen = list.filter(r => picked.has(r.id));
    if (!chosen.length) { toast('Nothing was selected, so nothing changed.'); return; }
    setBusy('discard');
    let done = 0; const failed: string[] = [];
    for (const r of chosen) {
      try { await (r.demo || r.production ? ConfigService.discardDraft(r.id) : ConfigService.remove(r.id)); done++; }
      catch (err) { failed.push(`${r.name}: ${(err as Error).message}`); }
    }
    setBusy(null);
    toast(`Discarded ${plural(done, 'draft')}.${failed.length ? ` ${failed.length} didn’t: ${failed.join('; ')}` : ''}`, { kind: failed.length ? 'error' : 'success', ms: failed.length ? 9000 : 5000 });
    Router.refresh();
    setTimeout(() => document.getElementById('hub-pub-h')?.focus(), 60);
  };
  const nd = st.drafts.length - lists.demo.length, np = st.demo.length - lists.prod.length;
  return (
    /* Stage counts stay as data for scripts and tests; they aren't shown */
    <section className="card hub-pub" aria-labelledby="hub-pub-h" id="hub-pub" data-draft={st.drafts.length} data-demo={st.demo.length} data-prod={st.live.length}>
      <div className="hub-bar">
        <h2 id="hub-pub-h" className="hub-bar-h" tabIndex={-1}>Publishing</h2>
        <div className="hub-acts">
          {discard && discardable.length > 0 && <Btn label={`Discard ${plural(discardable.length, 'draft')}`} icon="delete" variant="text" size="sm" data-hub="discard" busy={busy === 'discard'} busyLabel="Discarding" onClick={discardAll} />}
          <Btn label={lists.demo.length ? `Deploy ${plural(lists.demo.length, 'draft')} to demo` : 'Deploy to demo'} icon="science" variant="secondary" size="sm" data-hub="demo" disabled={!lists.demo.length && !canPending('deployDemo')} busy={busy === 'demo'} busyLabel={T.demo.busy} onClick={() => go('demo')} />
          <Btn label={lists.prod.length ? `Publish ${lists.prod.length} to production` : 'Publish to production'} icon="rocket_launch" variant="primary" size="sm" data-hub="prod" disabled={!lists.prod.length} busy={busy === 'prod'} busyLabel={T.prod.busy} onClick={() => go('prod')} />
          {direct && role !== 'marketing' && <Btn label={lists.direct.length ? `Publish ${plural(lists.direct.length, 'draft')} directly` : 'Publish drafts directly'} icon="bolt" variant="secondary" size="sm" data-hub="direct" disabled={!lists.direct.length && !canPending('publish')} busy={busy === 'direct'} busyLabel={T.direct.busy} onClick={() => go('direct')} />}
        </div>
      </div>
      {(nd > 0 || np > 0) && <p className="role-note"><Icon name="info" size={20} /><span>{[
        nd > 0 ? `${plural(nd, 'draft')} need${nd === 1 ? 's' : ''} a role that can deploy it` : '',
        np > 0 ? `${plural(np, 'item')} on demo need${np === 1 ? 's' : ''} an Admin or Super Admin to publish` : ''].filter(Boolean).join('. ')}.</span></p>}
    </section>
  );
}
