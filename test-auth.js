async function testAuth() {
  const email = `testuser_${Date.now()}@example.com`;
  const password = 'password123';
  const name = 'Test User';

  console.log('--- Testing Registration ---');
  let regRes;
  try {
    regRes = await fetch('http://localhost:3002/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, name })
    });
    const regData = await regRes.json();
    if (!regRes.ok) throw new Error(JSON.stringify(regData));
    console.log('Registration Success:', regData);
  } catch (err) {
    console.error('Registration Failed:', err.message);
    process.exit(1);
  }

  console.log('\n--- Testing Login ---');
  let loginRes, loginData;
  try {
    loginRes = await fetch('http://localhost:3002/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    loginData = await loginRes.json();
    if (!loginRes.ok) throw new Error(JSON.stringify(loginData));
    console.log('Login Success:', loginData);
  } catch (err) {
    console.error('Login Failed:', err.message);
    process.exit(1);
  }

  console.log('\n--- Testing Protected Route ---');
  let token = null;
  try {
    token = loginData?.data?.accessToken || loginData?.data?.token || loginData?.token;
  } catch (e) {}

  if (!token) {
    console.error('No token found in response!');
    process.exit(1);
  }

  try {
    const meRes = await fetch('http://localhost:3002/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` }
    });
    const meData = await meRes.json();
    if (!meRes.ok) throw new Error(JSON.stringify(meData));
    console.log('Protected Route Success:', meData);
  } catch (err) {
    console.error('Protected Route Failed:', err.message);
    process.exit(1);
  }
}

testAuth();
