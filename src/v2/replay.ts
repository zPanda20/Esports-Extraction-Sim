import {simulate} from './match';
import {simulate as v200} from './match-v200';
import {simulate as v201} from './match-v201';
import {simulate as v210} from './match-v210';
import {simulate as v220} from './match-v220';
import {simulate as v230} from './match-v230';
import {simulate as v240} from './match-v240';
import {simulate as v250} from './match-v250';
import {simulate as v260} from './match-v260';
import {ENGINE_VERSION, type MatchInput} from './model';

export function reconstructMatch(record:{engineVersion:string;inputSnapshot:MatchInput;checksum:string},frames=true) {
  const engine=({'2.0.0':v200,'2.0.1':v201,'2.1.0':v210,'2.2.0':v220,'2.3.0':v230,'2.4.0':v240,'2.5.0':v250,'2.6.0':v260,[ENGINE_VERSION]:simulate})[record.engineVersion];
  if(!engine)throw Error('This replay requires its original engine version. Its historical result remains available.');
  const replay=engine(record.inputSnapshot,frames);
  if(replay.checksum!==record.checksum)throw Error('Replay verification failed. Historical results were not changed.');
  return replay;
}
