"""AI 답장 · 편지 · 답글이 저장된 뒤 알림 보내기 (GitHub Actions에서 실행)

  python notify.py <patch.json>

- 알림 받을 기기 목록과 알림용 열쇠는 data/push.json (VAULT_KEY 로 암호화, 앱 설정의 '알림 켜기'가 만듦)
- 공개 저장소의 Actions 기록은 누구나 볼 수 있으니 대화 내용은 절대 print 하지 않음
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ai  # noqa: E402  (암호화·설정 읽기를 그대로 씀)

PUSH = 'data/push.json'


def message(patch, name):
    if patch.get('chat'):
        lines = ['📷 사진' if ai.PHOTO.fullmatch(b.get('text') or '') else (b.get('text') or '') for b in patch['chat']]
        return name, '\n'.join(x for x in lines if x), 'chat'
    if patch.get('letter'):
        return name, '편지가 도착했어요 ✉️', 'letter'
    if patch.get('reply'):
        return name, '편지에 답글이 왔어요 ✉️', 'letter'
    return None


def main():
    try:
        with open(sys.argv[1], encoding='utf-8') as f:
            patch = json.load(f)
    except (OSError, IndexError, ValueError):
        print('보낼 알림 없음')
        return
    push = ai.load(PUSH, None) or {}
    subs, key = push.get('subs') or [], (push.get('vapid') or {}).get('private')
    if not subs or not key:
        print('알림 켠 기기 없음')
        return
    cfg = ai.load(ai.CONFIG, None) or {}
    msg = message(patch, ai.C(cfg, 'ai_name'))
    if not msg:
        print('보낼 알림 없음')
        return
    title, body, tag = msg
    data = json.dumps({'title': title, 'body': ai.clip(body, 180), 'tag': tag}, ensure_ascii=False)

    from pywebpush import webpush, WebPushException
    sent = 0
    for s in subs:
        try:
            webpush(subscription_info={'endpoint': s['endpoint'], 'keys': s['keys']}, data=data,
                    vapid_private_key=key, vapid_claims={'sub': 'mailto:noreply@github.com'}, ttl=3600)
            sent += 1
        except WebPushException as e:
            print('[알림 실패]', getattr(getattr(e, 'response', None), 'status_code', ''))
        except Exception as e:  # 알림이 안 가도 답장 저장은 이미 끝났으니 멈추지 않음
            print('[알림 실패]', type(e).__name__)
    print(f'[알림] {sent}/{len(subs)}개 기기')


if __name__ == '__main__':
    main()
