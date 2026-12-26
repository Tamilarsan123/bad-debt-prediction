# DebtLens

Extract the ZIP. Drag the DebtLens folder into VS Code, then choose Terminal → New Terminal. Optional extensions appear under Extensions → @recommended (Python and Container Tools). No extension is required.

## Run with Docker Desktop

Start Docker Desktop. In the folder containing Dockerfile, run

    docker build -t debtlens .
    docker run --rm -p 127.0.0.1:8000:8000 debtlens

Open http://localhost:8000 and use 10482 or 10895. Follow Fetch details → Show risk score → Show interval → Show verdict. Click New assessment to start again. Stop with Ctrl+C.

## Deploy the demo to Railway

Install Node.js LTS and use your Railway account. Check your plan and usage charges before launching. Keep the model and repository private. Anyone with the public URL can run demo predictions unless you set APP_TOKEN.

    npm install -g @railway/cli
    railway login
    railway init
    railway up

Name the project debtlens. If prompted, create a new service for this folder. If the CLI needs an existing service, run railway add --service debtlens then railway up --service debtlens. Railway builds the Dockerfile and assigns PORT. After the health check passes, select the service → Settings → Networking → Generate Domain. Open that HTTPS URL. For updates run railway up again. Remove unused services to stop ongoing usage. For password protection set APP_TOKEN in service Variables, then sign in as analyst with that password.

## Files

- app.py loads the original pipeline, validates CSV data and serves the UI, GET /health, GET /config and POST /lookup (JSON body {"id":"10482"}).
- models/ contains best_model.pkl, model_comparison.csv and final_test_metrics.csv. The model matches HistGradientBoosting.pkl byte for byte. Only load trusted pickle files.
- web/ contains index.html, style.css and app.js. The displayed test metrics are static values from the supplied CSV.
- data/demo.csv holds six artificial examples with many zero-valued features. They demonstrate software behavior only.
- template.csv contains the 177 model input headers in order.
- Dockerfile, requirements.txt and railway.toml configure Python 3.13 and deployment. Ignore files exclude private data. .vscode/ contains extension recommendations.

## Connect real records privately

Use the same numeric transformations and one-hot encoding as training. Copy template.csv to data/customers.csv and populate every column. Customer must be a unique digit string, up to 18 digits. No missing or infinite values. Restart with a read-only volume. In PowerShell or Bash, set APP_TOKEN in your environment to a random password of at least 20 characters, then run

    docker run --rm -p 127.0.0.1:8000:8000 -e APP_TOKEN -v "${PWD}/data:/app/data:ro" debtlens

Sign in as analyst. On Railway use a protected volume mounted at /app/data with customers.csv provisioned separately and readable by UID 10001. Set APP_TOKEN before adding data. Verify the UI says Private data. Keep customer files out of source control and images. Use HTTPS, individual access controls and audit logging before multi-user use.

## Interpretation

The original RFE pipeline selects 100 features including Customer. Review ID leakage. Class 1 is assumed bad. Set BAD_CLASS=0 if your training dictionary confirms the reverse. Verdict uses predict(), score uses predict_proba(), and raw margin uses decision_function() oriented toward the configured class. Balanced weighting means scores need calibration. Reported test precision was only 19.99%. Validate labels, feature encoding, bias, performance and intended use before any financial decision.

A single fitted model gives no validated per-customer confidence bounds here. For optional 95% percentile intervals supply data/bootstrap.csv alongside private records. Use Customer,draw1,draw2,... with at least 200 class-1 probabilities per row from independent bootstrap refits of the full pipeline on resampled training rows, predicting the same fixed customer. Regenerate after model or data changes. The app takes the 2.5th and 97.5th percentiles. These describe score variability under refitting, not individual outcome certainty. Without draws the interval step shows unavailable.
