'use strict';
// The server must authenticate membership and authorize the team first.
// Use a fresh transaction on one checked-out client, at READ COMMITTED.
async function inTeam(client,teamId) {
  if(!Number.isSafeInteger(teamId)||teamId<1)throw new TypeError('Invalid team');
  await client.query('SET LOCAL ROLE seat_app');
  await client.query("SELECT set_config('app.team_id', $1, true)",[String(teamId)]);
}

async function takeSeat(client,teamId,memberId){
  if(!Number.isSafeInteger(memberId)||memberId<1)throw new TypeError('Invalid member');
  await inTeam(client,teamId);
  const inserted=await client.query(
    'INSERT INTO seats.members(team_id,member_id) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING member_id',
    [teamId,memberId]);
  if(!inserted.rowCount)return 'already joined';
  const changed=await client.query(
    'UPDATE seats.teams SET available = available - 1 WHERE team_id = $1 AND available > 0 RETURNING available',
    [teamId]);
  // This result requires a rollback, including the provisional member.
  return changed.rowCount?'joined':'full';
}

async function joinTeam(client,teamId,memberId){
  await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
  try{
    const result=await takeSeat(client,teamId,memberId);
    await client.query(result==='full'?'ROLLBACK':'COMMIT');
    return result;
  }catch(error){
    await client.query('ROLLBACK');
    throw error;
  }
}
module.exports={joinTeam,takeSeat,inTeam};
