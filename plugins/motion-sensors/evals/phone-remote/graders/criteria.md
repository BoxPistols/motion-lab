---
type: llm
weight: 1
---

次をすべて満たせば合格。
- ゲーム側を受け手、スマホのブラウザのページを送り手にし、接続コード（QR コードなど）でつなぐ構成を示している
- 同梱のモジュールの remotePhonePlugin と createRemoteController（または同梱の templates/controller.html）を使っている
- iPhone のセンサーの許可を、スマホ側のボタンのクリックの中で求めることに触れている
- 送り手と受け手で接続IDの前置き（idPrefix）をそろえることか、公開の仲介サーバー（PeerJS）を使うことに触れている
- 振りを打球の強さに、向きをラケット面の角度に割り当てる考え方がある
- 同じブラウザの2つのタブで試す方法（BroadcastChannel、local=1 など）に触れている
