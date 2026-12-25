import { Pic, Button, Layer, vars } from '../kit.tsx';
import { Comb } from '../icons.tsx';
import { TOUCH } from '../../settings.ts';
import { act, type Ui } from '../store.ts';

export const Loading = ({ info }: { info: NonNullable<Ui['loading']> }) => <div className="load" role="status">{info.track && <Pic dir="tracks" id={info.track} />}<div><b className="shout">{info.name}</b>{info.crew.length > 0 && <p>{info.crew.map((c, i) => <span key={c} style={vars({ '--i': i })}><Pic dir="chars" id={c} /></span>)}</p>}<i /><em>{info.tip}</em></div></div>;
export const Intro = ({ info }: { info: NonNullable<Ui['intro']> }) => <div className="fly" onClick={act.skip}><div>{info.stage && <small>{info.stage}</small>}<b className="shout">{info.name}</b><span>{info.desc}</span></div><p>{TOUCH ? 'Chạm để bỏ qua' : 'Bấm ĐỒ hoặc phím cách để bỏ qua'}</p></div>;
export const Pause = () => <Layer className="veil" label="Tạm dừng" modal>
  <div className="sheet pause"><Comb /><h2>Tạm dừng</h2>
    <Button look="gold" size="xl" icon="play" first onClick={act.resume}>Chơi tiếp</Button>
    <Button size="l" icon="replay" onClick={act.restart}>Đua lại</Button>
    <div className="pair"><Button size="l" icon="help" onClick={() => act.guide(true)}>Cách chơi</Button><Button size="l" icon="gear" onClick={() => act.settings(true)}>Cài đặt</Button></div>
    <div className="pair"><Button size="l" icon="map" onClick={act.lobby}>Đổi đường</Button><Button size="l" icon="home" sound="back" onClick={act.home}>Màn chính</Button></div>
  </div></Layer>;
