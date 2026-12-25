import { TOUCH } from '../../settings.ts';
import { Button, Layer } from '../kit.tsx';
import { Icon } from '../icons.tsx';
import { act, useUi } from '../store.ts';
import { Tools } from './Home.tsx';
import { Qr } from './Qr.tsx';

export function Join() {
  const room = useUi((s) => s.room), online = useUi((s) => s.online);
  return <Layer className="join" label="Vào chơi">
    <header className="top"><Button look="night" icon="back" label="Về màn chính" sound="back" onClick={act.home} /><h2>Ai chơi nào?</h2></header>
    <section className="sheet ways">
      <div className="way"><Qr /><div><h3>Dùng iPhone làm tay cầm</h3>
        <ol><li>Nối iPhone vào cùng Wi-Fi với máy này.</li><li>Mở Camera, quét mã rồi bấm vào liên kết.</li><li>Thêm người thì quét tiếp, tối đa 4 người.</li></ol>
        {!online && room.code && <p className="code"><span>Mã phòng</span><b>{room.code}</b><small>{room.url.replace(/\/c\?.*/, '')}</small></p>}</div></div>
      <div className="way alone"><Icon name={TOUCH ? 'touch' : 'keyboard'} /><div><h3>{TOUCH ? 'Chơi ngay trên máy này' : 'Không có điện thoại?'}</h3><p>{TOUCH ? 'Vuốt bên trái để lái, bấm nút bên phải để drift.' : 'Lái bằng phím mũi tên, phím cách để drift.'}</p></div>
        <Button look="gold" size="l" first onClick={act.keyboard}>{TOUCH ? 'Chơi trên máy này' : 'Chơi bằng bàn phím'}</Button></div>
    </section>
    <Tools />
  </Layer>;
}
