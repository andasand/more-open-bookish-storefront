"""Run locally once, before exposing the API; public signup cannot claim this name."""
from getpass import getpass
import main
if not main.ADMIN:
    raise SystemExit('Set SHOP_ADMIN first.')
password=getpass('Administrator password (12+ characters): ')
if len(password)<12 or len(password)>128:
    raise SystemExit('Password must be 12–128 characters.')
main.initialize()
with main.connect() as db:
    db.execute('INSERT INTO users(username,password_hash) VALUES(?,?)',
               (main.ADMIN,main.hash_password(password)))
    db.commit()
print('Administrator provisioned.')
