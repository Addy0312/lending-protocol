import * as StellarSdk from "@stellar/stellar-sdk";
import fs from "fs";

const rpcUrl = "https://soroban-testnet.stellar.org";
const networkPassphrase = StellarSdk.Networks.TESTNET;
const rpc = new StellarSdk.rpc.Server(rpcUrl);

const keypair = StellarSdk.Keypair.random();
console.log("Generated Testnet Keypair:", keypair.publicKey());

async function main() {
  console.log("Funding account via Friendbot...");
  await fetch(`https://friendbot.stellar.org?addr=${keypair.publicKey()}`);
  console.log("Account funded!");

  let account = await rpc.getAccount(keypair.publicKey());
  let source = new StellarSdk.Account(keypair.publicKey(), account.sequenceNumber());

  const wasm = fs.readFileSync("../contracts/target/wasm32-unknown-unknown/release/lending_protocol_opt.wasm");

  console.log("Uploading WASM...");
  let uploadTx = new StellarSdk.TransactionBuilder(source, {
    fee: "1000000",
    networkPassphrase,
  })
    .addOperation(StellarSdk.Operation.invokeHostFunction({
      func: StellarSdk.xdr.HostFunction.hostFunctionTypeUploadContractWasm(wasm),
      auth: []
    }))
    .setTimeout(300)
    .build();

  const uploadSim = await rpc.simulateTransaction(uploadTx);
  if (StellarSdk.rpc.Api.isSimulationError(uploadSim)) {
    throw new Error("Upload simulation failed: " + JSON.stringify(uploadSim));
  }
  
  uploadTx = StellarSdk.rpc.assembleTransaction(uploadTx, uploadSim).build();
  uploadTx.sign(keypair);

  let uploadResp = await rpc.sendTransaction(uploadTx);
  if (uploadResp.status === "ERROR") throw new Error("Upload failed: " + JSON.stringify(uploadResp));

  let wasmId;
  while (true) {
    let status = await rpc.getTransaction(uploadResp.hash);
    if (status.status === "SUCCESS") {
      wasmId = status.returnValue ? status.returnValue.bytes().toString('hex') : status.resultMetaXdr.v3().sorobanMeta().returnValue().bytes().toString('hex');
      console.log("WASM Uploaded! ID:", wasmId);
      break;
    } else if (status.status === "FAILED") {
      throw new Error("WASM upload failed on chain");
    }
    await new Promise(r => setTimeout(r, 1000));
  }

  console.log("Deploying contract...");
  account = await rpc.getAccount(keypair.publicKey());
  source = new StellarSdk.Account(keypair.publicKey(), account.sequenceNumber());

  const contractIdPreimage = StellarSdk.xdr.ContractIdPreimage.contractIdPreimageFromAddress(
    new StellarSdk.xdr.ContractIdPreimageFromAddress({
      address: StellarSdk.Address.fromString(keypair.publicKey()).toScAddress(),
      salt: Buffer.alloc(32)
    })
  );

  let deployTx = new StellarSdk.TransactionBuilder(source, {
    fee: "1000000",
    networkPassphrase,
  })
    .addOperation(StellarSdk.Operation.invokeHostFunction({
      func: StellarSdk.xdr.HostFunction.hostFunctionTypeCreateContract(
        new StellarSdk.xdr.CreateContractArgs({
          contractIdPreimage,
          executable: StellarSdk.xdr.ContractExecutable.contractExecutableWasm(Buffer.from(wasmId, 'hex'))
        })
      ),
      auth: []
    }))
    .setTimeout(300)
    .build();

  const deploySim = await rpc.simulateTransaction(deployTx);
  if (StellarSdk.rpc.Api.isSimulationError(deploySim)) {
    throw new Error("Deploy simulation failed: " + JSON.stringify(deploySim));
  }

  deployTx = StellarSdk.rpc.assembleTransaction(deployTx, deploySim).build();
  deployTx.sign(keypair);

  let deployResp = await rpc.sendTransaction(deployTx);
  if (deployResp.status === "ERROR") throw new Error("Deploy failed");

  let contractId;
  while (true) {
    let status = await rpc.getTransaction(deployResp.hash);
    if (status.status === "SUCCESS") {
      contractId = StellarSdk.scValToNative(status.returnValue || status.resultMetaXdr.v3().sorobanMeta().returnValue());
      console.log("===================================");
      console.log("CONTRACT DEPLOYED SUCCESSFULLY!");
      console.log("CONTRACT_ID =", contractId);
      console.log("===================================");
      break;
    } else if (status.status === "FAILED") {
      throw new Error("Deploy failed on chain");
    }
    await new Promise(r => setTimeout(r, 1000));
  }
  
  console.log("Initializing contract...");
  const admin = keypair.publicKey();
  const xlmToken = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC"; // Native XLM contract on Testnet
  
  account = await rpc.getAccount(keypair.publicKey());
  source = new StellarSdk.Account(keypair.publicKey(), account.sequenceNumber());
  
  const contract = new StellarSdk.Contract(contractId);
  const initOp = contract.call("init", 
    StellarSdk.nativeToScVal(admin, {type: "address"}),
    StellarSdk.nativeToScVal(xlmToken, {type: "address"})
  );
  
  let initTx = new StellarSdk.TransactionBuilder(source, { fee: "100000", networkPassphrase })
    .addOperation(initOp)
    .setTimeout(30)
    .build();
    
  const initSim = await rpc.simulateTransaction(initTx);
  if (StellarSdk.rpc.Api.isSimulationError(initSim)) {
    throw new Error("Init simulation failed: " + JSON.stringify(initSim));
  }
  initTx = StellarSdk.rpc.assembleTransaction(initTx, initSim).build();
  initTx.sign(keypair);
  
  let initResp = await rpc.sendTransaction(initTx);
  while (true) {
    let status = await rpc.getTransaction(initResp.hash);
    if (status.status === "SUCCESS") {
      console.log("Contract initialized!");
      
      let envContent = fs.readFileSync(".env.example", "utf-8");
      envContent = envContent.replace("NEXT_PUBLIC_CONTRACT_ID=", `NEXT_PUBLIC_CONTRACT_ID=${contractId}`);
      fs.writeFileSync(".env.local", envContent);
      console.log("Wrote CONTRACT_ID to .env.local");
      break;
    } else if (status.status === "FAILED") {
      throw new Error("Init failed on chain");
    }
    await new Promise(r => setTimeout(r, 1000));
  }
}

main().catch(console.error);
