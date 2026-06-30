import http.client
import json

conn = http.client.HTTPSConnection("api.apify.com")
payload = json.dumps({
  "addParentData": False,
  "directUrls": [
    "https://www.instagram.com/reels/DaFqadKT7pz/"
  ],
  "resultsLimit": 200,
  "resultsType": "posts",
  "searchLimit": 1,
  "searchType": "hashtag"
})
headers = {
  'Content-Type': 'application/json',
  'Accept': 'application/json',
  'Authorization': 'Bearer <token>'
}
conn.request("POST", "/v2/actors/RB9HEZitC8hIUXAha/run-sync-get-dataset-items", payload, headers)
res = conn.getresponse()
data = res.read()
print(data.decode("utf-8"))