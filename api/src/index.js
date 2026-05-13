"use strict";
/**
 * VotingAPI — high-level interface over the Midnight voting contract.
 *
 * Orchestrates the full lifecycle: deploy → initialize → addVoter →
 * voteCommit → advanceToReveal → voteReveal → advanceToFinal → getTally.
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.VotingAPI = void 0;
var Voting = require("@voting-compact/contract");
var midnight_js_contracts_1 = require("@midnight-ntwrk/midnight-js-contracts");
var rxjs_1 = require("rxjs");
var contract_1 = require("@voting-compact/contract");
// ─── Helpers ──────────────────────────────────────────────────────────────────
function randomBytes32() {
    var buf = new Uint8Array(32);
    globalThis.crypto.getRandomValues(buf);
    return buf;
}
// ─── VotingAPI class ──────────────────────────────────────────────────────────
var VotingAPI = /** @class */ (function () {
    function VotingAPI(deployedContract, providers, logger) {
        var _this = this;
        this.deployedContract = deployedContract;
        this.providers = providers;
        this.logger = logger;
        this.deployedContractAddress =
            deployedContract.deployTxData.public.contractAddress;
        providers.privateStateProvider.setContractAddress(this.deployedContractAddress);
        this.state$ = (0, rxjs_1.combineLatest)([
            providers.publicDataProvider
                .contractStateObservable(this.deployedContractAddress, {
                type: "latest",
            })
                .pipe((0, rxjs_1.map)(function (cs) { return Voting.ledger(cs.data); })),
            (0, rxjs_1.from)(providers.privateStateProvider.get(contract_1.votingPrivateStateKey)),
        ]).pipe((0, rxjs_1.map)(function (_a) {
            var ledger = _a[0], privateState = _a[1];
            // derivePk(sk) = persistentCommit("vote:udao:pk", sk).
            // For the deployer, ledger.organizer == derivePk(secretKey) by construction.
            // For a joiner their derivePk can't be computed without running the circuit,
            // so we show the organizer pk as a placeholder (it's still useful for the
            // deployer to copy-paste when adding themselves as a voter).
            var myPk = ledger.organizer;
            var myVoterPkHex = _this.hexOf(myPk);
            return {
                contractAddress: _this.deployedContractAddress,
                phase: ledger.state,
                topic: ledger.topic.is_some ? ledger.topic.value : null,
                commitDeadline: ledger.commitDeadline,
                revealDeadline: ledger.revealDeadline,
                yesCount: ledger.yes,
                noCount: ledger.no,
                round: ledger.round,
                isOrganizer: _this.hexOf(myPk) === _this.hexOf(ledger.organizer),
                voterStatus: _this.voterStatus(ledger, privateState, myPk),
                myVoterPkHex: myVoterPkHex,
            };
        }));
    }
    // ─── Organizer actions ───────────────────────────────────────────────────────
    VotingAPI.prototype.initialize = function (topic, commitDeadline, revealDeadline) {
        return __awaiter(this, void 0, void 0, function () {
            var _a;
            return __generator(this, function (_b) {
                switch (_b.label) {
                    case 0:
                        (_a = this.logger) === null || _a === void 0 ? void 0 : _a.info("initialize: topic=\"".concat(topic, "\""));
                        return [4 /*yield*/, this.deployedContract.callTx.initialize(topic, commitDeadline, revealDeadline)];
                    case 1:
                        _b.sent();
                        return [2 /*return*/];
                }
            });
        });
    };
    VotingAPI.prototype.addVoter = function (voterPk) {
        return __awaiter(this, void 0, void 0, function () {
            var _a;
            return __generator(this, function (_b) {
                switch (_b.label) {
                    case 0:
                        (_a = this.logger) === null || _a === void 0 ? void 0 : _a.info("addVoter: pk=".concat(this.hexOf(voterPk)));
                        return [4 /*yield*/, this.deployedContract.callTx.addVoter(voterPk)];
                    case 1:
                        _b.sent();
                        return [2 /*return*/];
                }
            });
        });
    };
    VotingAPI.prototype.advanceToReveal = function () {
        return __awaiter(this, void 0, void 0, function () {
            var _a;
            return __generator(this, function (_b) {
                switch (_b.label) {
                    case 0:
                        (_a = this.logger) === null || _a === void 0 ? void 0 : _a.info("advanceToReveal");
                        return [4 /*yield*/, this.deployedContract.callTx.advanceToReveal()];
                    case 1:
                        _b.sent();
                        return [2 /*return*/];
                }
            });
        });
    };
    VotingAPI.prototype.advanceToFinal = function () {
        return __awaiter(this, void 0, void 0, function () {
            var _a;
            return __generator(this, function (_b) {
                switch (_b.label) {
                    case 0:
                        (_a = this.logger) === null || _a === void 0 ? void 0 : _a.info("advanceToFinal");
                        return [4 /*yield*/, this.deployedContract.callTx.advanceToFinal()];
                    case 1:
                        _b.sent();
                        return [2 /*return*/];
                }
            });
        });
    };
    // ─── Voter actions ───────────────────────────────────────────────────────────
    VotingAPI.prototype.voteCommit = function (ballot) {
        return __awaiter(this, void 0, void 0, function () {
            var _a;
            return __generator(this, function (_b) {
                switch (_b.label) {
                    case 0:
                        (_a = this.logger) === null || _a === void 0 ? void 0 : _a.info("voteCommit: ballot=".concat(ballot));
                        return [4 /*yield*/, this.deployedContract.callTx.voteCommit(ballot)];
                    case 1:
                        _b.sent();
                        return [2 /*return*/];
                }
            });
        });
    };
    VotingAPI.prototype.voteReveal = function () {
        return __awaiter(this, void 0, void 0, function () {
            var _a;
            return __generator(this, function (_b) {
                switch (_b.label) {
                    case 0:
                        (_a = this.logger) === null || _a === void 0 ? void 0 : _a.info("voteReveal");
                        return [4 /*yield*/, this.deployedContract.callTx.voteReveal()];
                    case 1:
                        _b.sent();
                        return [2 /*return*/];
                }
            });
        });
    };
    VotingAPI.prototype.getTally = function () {
        return __awaiter(this, void 0, void 0, function () {
            return __generator(this, function (_a) {
                return [2 /*return*/, this.deployedContract.callTx.getTally()];
            });
        });
    };
    // ─── Static factory methods ─────────────────────────────────────────────────
    VotingAPI.deploy = function (providers, logger) {
        return __awaiter(this, void 0, void 0, function () {
            var secretKey, deployed;
            return __generator(this, function (_a) {
                switch (_a.label) {
                    case 0:
                        logger === null || logger === void 0 ? void 0 : logger.info("deployContract");
                        secretKey = randomBytes32();
                        return [4 /*yield*/, (0, midnight_js_contracts_1.deployContract)(providers, {
                                compiledContract: contract_1.VotingCompiledContract,
                                privateStateId: contract_1.votingPrivateStateKey,
                                initialPrivateState: (0, contract_1.createVotingPrivateState)(secretKey),
                            })];
                    case 1:
                        deployed = _a.sent();
                        return [2 /*return*/, new VotingAPI(deployed, providers, logger)];
                }
            });
        });
    };
    VotingAPI.join = function (providers, contractAddress, logger) {
        return __awaiter(this, void 0, void 0, function () {
            var existing, deployed;
            return __generator(this, function (_a) {
                switch (_a.label) {
                    case 0:
                        logger === null || logger === void 0 ? void 0 : logger.info({ joinContract: contractAddress });
                        providers.privateStateProvider.setContractAddress(contractAddress);
                        return [4 /*yield*/, providers.privateStateProvider.get(contract_1.votingPrivateStateKey)];
                    case 1:
                        existing = (_a.sent());
                        return [4 /*yield*/, (0, midnight_js_contracts_1.findDeployedContract)(providers, {
                                contractAddress: contractAddress,
                                compiledContract: contract_1.VotingCompiledContract,
                                privateStateId: contract_1.votingPrivateStateKey,
                                initialPrivateState: existing !== null && existing !== void 0 ? existing : (0, contract_1.createVotingPrivateState)(randomBytes32()),
                            })];
                    case 2:
                        deployed = _a.sent();
                        return [2 /*return*/, new VotingAPI(deployed, providers, logger)];
                }
            });
        });
    };
    // ─── Utilities ───────────────────────────────────────────────────────────────
    VotingAPI.prototype.hexOf = function (bytes) {
        return Array.from(bytes)
            .map(function (b) { return b.toString(16).padStart(2, "0"); })
            .join("");
    };
    VotingAPI.prototype.voterStatus = function (ledger, ps, myPk) {
        if (ps.voterState === 2 /* revealed */)
            return "revealed";
        if (ps.voterState === 1 /* committed */)
            return "committed";
        if (ledger.eligibleVoters.findPathForLeaf(myPk) !== undefined)
            return "eligible";
        return "ineligible";
    };
    return VotingAPI;
}());
exports.VotingAPI = VotingAPI;
__exportStar(require("./types.js"), exports);
