import express from "express";
import db from "./mongo-con.js";
import {
	ObjectId
} from "mongodb";

// import { appCheckVerification } from "./firebase-service.js";


// import { createRequire } from 'module';
// const require = createRequire(import.meta.url);
// const dataFetch = require('./prods-open.json');


const router = express.Router();

const dictColor = (data) => {
	if (data < 0.50) {
		return '#E4D00A'
	}
	if (data < 1) {
		return 'blue'
	}
	if (data === 1) return 'green'
	if (data > 1) return 'red'
}

const fillColor = (solicitado, aplicado) => {
	if (solicitado === aplicado) {
		return 'green'
	}
	if (aplicado > 0) {
		return '#E4D00A'
	}
	if (aplicado === 0) {
		return 'red'
	}
	return 'blue'
}

const colorDict = [
	{
		tipo: "Acaricida",
		color: "rgba(221,129,83)",
	},
	{
		tipo: "Inseticida",
		color: "rgb(218,78,75)"
	},
	{
		tipo: "Herbicida",
		color: "rgb(166,166,54)"
	},
	{
		tipo: "Adjuvante",
		color: "rgb(136,171,172)"
	},
	{
		tipo: "Óleo",
		color: "rgb(120,161,144)"
	},
	{
		tipo: "Óleo Mineral/Vegetal",
		color: "rgb(120,161,144)"
	},
	{
		tipo: "Micronutrientes",
		color: "rgb(118,192,226)"
	},
	{
		tipo: "Fungicida",
		color: "rgb(238,165,56)"
	},
	{
		tipo: "Fertilizante",
		color: "rgb(76,180,211)"
	},
	{
		tipo: "Nutrição ",
		color: "rgb(87,77,109)"
	},
	{
		tipo: "Biológico",
		color: "rgb(69,133,255)"
	}
];

const getColorChip = (data) => {
	const folt = colorDict.filter((tipo) => tipo.tipo === data);
	if (folt.length > 0) {
		return folt[0].color;
	} else {
		return "rgb(255,255,255,0.1)";
	}
};

function isAuth(req, res, next) {
	const authHeader = req.headers.authorization || "";

	const allowedTokens = [
		process.env.NODE_APP_DJANGO_TOKEN,
		process.env.NODE_APP_DJANGO_TOKEN_VITOR,
	].filter(Boolean);

	const isAllowed = allowedTokens.some(
		(token) => authHeader === `Token ${token}`
	);

	if (isAllowed) {
		console.log("usuário permitido");
		return next();
	}

	return res.status(401).json({
		error: "Sem Permissão",
	});
}



const getCodeNumber = (code) => {
	if (!code) return 0;
	const match = code.match(/\d+/);
	return match ? parseInt(match[0], 10) : 0;
};


const LOCAL_TIMEZONE_OFFSET = "-03:00";

const toLocalDateTime = (value) => {
	if (!value) return null;

	const str = String(value).trim();

	// Se vier só YYYY-MM-DD, transforma em datetime local seguro.
	if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
		return `${str}T12:00:00.000${LOCAL_TIMEZONE_OFFSET}`;
	}

	// Se já vier com timezone, mantém como está.
	if (/[zZ]$|[+-]\d{2}:\d{2}$/.test(str)) {
		return str;
	}

	// Se vier datetime sem timezone, fixa timezone local.
	if (/^\d{4}-\d{2}-\d{2}T/.test(str)) {
		return `${str}${LOCAL_TIMEZONE_OFFSET}`;
	}

	return str;
};

const toDateKey = (value) => {
	if (!value) return "";

	const str = String(value).trim();

	// Mantém somente a parte YYYY-MM-DD para ordenação e agrupamento.
	if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
		return str.slice(0, 10);
	}

	return str;
};

const toDateOnly = (value) => {
	if (!value) return null;

	const str = String(value).trim();

	// Se vier YYYY-MM-DD ou datetime ISO, mantém somente a data.
	if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
		return str.slice(0, 10);
	}

	return str;
};

// This section will help you get a list of all the records.
// router.get("/", [appCheckVerification], async (req, res) => {
router.get("/", async (req, res) => {
	const today = new Date();
	const getDay = new Date(new Date().setDate(today.getDate() - 30));
	const formatDay = getDay.toISOString().split("T")[0];
	console.log("gerando os dados solicitados");
	console.log("Access Token firebase: ,", req.header("X-Firebase-AppCheck"));
	const {
		safra,
		ciclo
	} = req.query.safraCiclo;
	console.log("Safra: ", safra, "Ciclo: ", ciclo);
	let collection = db.collection("aplicacoes");
	const safra_2025_2026 = "2025/2026"
	const safra_2026_2027 = "2026/2027";
	const safra_2027_2028 = "2027/2028"
	let results = await collection
		.find({
			$and: [
				{
					$or: [
						{
							"plantations.plantation.harvest_name": safra
						}, {
							"plantations.plantation.harvest_name": safra_2025_2026
						}, {
							"plantations.plantation.harvest_name": safra_2026_2027
						}, {
							"plantations.plantation.harvest_name": safra_2027_2028
						}
					]
				}, {
					$or: [{
						status: "sought"
					}, {
						date: {
							$gte: formatDay
						}
					}]
				}
			]
		}, {
			projection: {
				charge: 0, // Exclude the 'charge' field from the result,
				"inputs.plantations_costs": 0,
				"plantations.plantation.plot": 0,
				"plantations.plantation.geo_points": 0
			}
		})
		// .find({ code: "AP20", date: { $gte: "2023-07-01" } })
		// .find({ date: { $gte: "2023-07-01" } })
		.toArray();
	res.send(results).status(200);
	console.log("Dados gerados com sucessoso");
});

router.get("/pluviometria", async (req, res) => {
	let collection = db.collection("pluviometria");
	// console.log(req.query);
	// console.log(req.query.qua);
	const today = new Date();
	const getDay = new Date(new Date().setDate(today.getDate() - 8));
	const formatDay = getDay.toISOString().split("T")[0];
	let results = await collection
		.find({
			$and: [{
				date: {
					$gte: formatDay
				}
			}]
		})
		.toArray();
	const data = {
		quantidade: results.length,
		result: results
	};
	res.send(data).status(200);
});

router.get("/datadetail", async (req, res) => {
	console.log("gerando os dados solicitados para tabela do farmbox");
	console.log("Access Token firebase: ,", req.header("X-Firebase-AppCheck"));
	let collection = db.collection("aplicacoes");
	const safra_2023_2024 = "2023/2024"
	const safra_2024_2025 = "2024/2025"
	const safra_2025_2026 = "2025/2026"

	const {
		safra,
		ciclo
	} = req.query.safraCiclo;
	console.log('safra request: ', safra)
	let results = await collection
		.find({
			$or: [
				// 	{
				// 	"plantations.plantation.harvest_name": safra_2024_2025
				// },
				{
					"plantations.plantation.harvest_name": safra
				},
			],
			// $and: [
			// {
			// 	"plantations.plantation.cycle": parseInt(ciclo)
			// }
			// ]
			// $or: [{ status: "sought" }, { date: { $gte: "2023-07-17" } }]
		}, {
			projection: {
				charge: 0, // Exclude the 'charge' field from the result,
				"inputs.plantations_costs": 0,
				"plantations.plantation.plot": 0,
				"plantations.plantation.geo_points": 0,
			}
		})
		// .find({ code: "AP20", date: { $gte: "2023-07-01" } })
		// .find({ date: { $gte: "2023-07-01" } })
		.toArray();
	res.send(results).status(200);
});

router.get("/data-detail-plantio", async (req, res) => {
	console.log("Access Token firebase: ,", req.header("X-Firebase-AppCheck"));
	let collection = db.collection("aplicacoes");
	// const { safra, ciclo } = req.query

	const {
		safra,
		ciclo
	} = req.query.safraCiclo
	let results = await collection
		.find({
			inputs: {
				$elemMatch: {
					"input.name": "Colheita de Grãos "
				}
			},
			plantations: {
				$elemMatch: {
					"plantation.harvest_name": safra,
					"plantation.cycle": parseInt(ciclo)
				}
			}
		}, {
			projection: {
				charge: 0, // Exclude the 'charge' field from the result,
				"inputs.plantations_costs": 0,
				"plantations.plantation.plot": 0,
				"plantations.plantation.geo_points": 0,
			}
		})
		.toArray();
	// .explain("executionStats")
	if (!results) res.send("Not found").status(404);
	else res.send(results).status(200);
});


router.get("/data-open-apps", async (req, res) => {
	console.log('pegando dados das aplicacoes em aberto')
	let collection = db.collection('aplicacoes');
	const safra_2023_2024 = "2023/2024"
	const safra_2024_2025 = "2024/2025"
	const safra_2025_2026 = "2025/2026"

	let results = await collection
		.find({
			$or: [{
				"plantations.plantation.harvest_name": safra_2024_2025
			},
			{
				"plantations.plantation.harvest_name": safra_2025_2026
			},
			],
			status: "sought"
		}, {
			projection: {
				charge: 0, // Exclude the 'charge' field from the result,
				"inputs.plantations_costs": 0,
				"plantations.plantation.plot": 0,
				"plantations.plantation.geo_points": 0,
			}
		})
		.toArray();
	res.send(results).status(200)

})

router.get("/data-open-apps-fetch-app", isAuth, async (req, res) => {
	console.log("pegando dados das aplicacoes em aberto");

	let collection = db.collection("aplicacoes");

	const safra_2023_2024 = "2023/2024";
	const safra_2024_2025 = "2024/2025";
	const safra_2025_2026 = "2025/2026";
	const safra_2026_2027 = "2026/2027";
	const safra_2027_2028 = "2027/2028";

	let results = await collection
		.find(
			{
				$or: [
					{
						"plantations.plantation.harvest_name": safra_2024_2025,
					},
					{
						"plantations.plantation.harvest_name": safra_2025_2026,
					},
					{
						"plantations.plantation.harvest_name": safra_2026_2027,
					},
					{
						"plantations.plantation.harvest_name": safra_2027_2028,
					},
				],
				status: "sought",
			},
			{
				projection: {
					charge: 0,
					"inputs.plantations_costs": 0,
					"plantations.plantation.plot": 0,
					"plantations.plantation.geo_points": 0,
				},
			}
		)
		.toArray();

	const getUnitFormat = {
		l_ha: "L/Ha",
		kg_ha: "Kg/Ha",
		un_ha: "Un/Ha",
	};

	const formatedArr = results.map((data) => {
		const operation = data.inputs.filter(
			(input) => input.input.input_type_name === "Operação"
		);

		const apNumber = data.code;
		const idAp = data.id;
		const farmName = data.plantations[0].plantation.farm_name;
		const farmId = data.plantations[0].plantation.farm.id;
		const cultura =
			data.plantations[0]?.plantation?.culture_name ||
			data.plantations[0]?.plantation?.planned_culture_name ||
			"";

		const safra = data.plantations[0].plantation.harvest_name;
		const ciclo = data.plantations[0].plantation.cycle;
		const safraCicloOrder = Number(safra.replace("/", "") + ciclo);

		const dateAp = toLocalDateTime(data.date);
		const dateApKey = toDateKey(data.date);

		const endDateAp = toLocalDateTime(data.end_date);
		const endDateApKey = toDateKey(data.end_date);

		const operationResult = operation
			? operation[0]?.input?.name.trim()
			: "Sem Operação";

		const products = data.inputs.map((input) => {
			const colorChip = getColorChip(input?.input?.input_type_name);

			return {
				idFarmbox: input?.input?.id ?? null,
				id_farmbox: input?.input?.id ?? null,

				product: input?.input?.name || "",
				type: input?.input?.input_type_name || "",
				inputTypeId: input?.input?.input_type_id ?? null,

				quantidadeSolicitada: input?.sought_quantity ?? 0,
				doseSolicitada: input?.sought_dosage_value ?? 0,
				unit: getUnitFormat[input?.input?.dosage_unit] || "",
				colorChip,
			};
		});

		const parcelas = data.plantations.map((plantation) => {
			const parcela = plantation.plantation.name;
			const areaSolicitada = plantation.sought_area;
			const areaAplicada = plantation.applied_area;
			const parcelaId = plantation.id;
			const parcelaAppPlantationId = plantation?.plantation?.id;

			const variedade =
				plantation?.plantation?.variety_name ||
				plantation?.plantation?.planned_variety_name ||
				"";

			const cultura =
				plantation?.plantation?.culture_name ||
				plantation?.plantation?.planned_culture_name ||
				"";

			const date = toLocalDateTime(plantation?.plantation?.date);
			const dateKey = toDateKey(plantation?.plantation?.date);

			const date_prev_colheita = toLocalDateTime(
				plantation?.plantation?.harvest_prediction_date
			);
			const date_prev_colheita_key = toDateKey(
				plantation?.plantation?.harvest_prediction_date
			);

			const fillColorParce = fillColor(areaSolicitada, areaAplicada);

			return {
				parcela,
				areaSolicitada,
				areaAplicada,
				parcelaId,
				fillColorParce,
				variedade,
				cultura,
				date,
				dateKey,
				date_prev_colheita,
				date_prev_colheita_key,
				parcelaAppPlantationId,
			};
		});

		const sortedParcelas = parcelas
			.sort((a, b) => a.parcela.localeCompare(b.parcela))
			.sort((a, b) => a.fillColorParce.localeCompare(b.fillColorParce));

		const areaTotalSolicitada = parcelas.reduce(
			(acc, curr) => (acc += curr.areaSolicitada),
			0
		);

		const areaTotalAplicada = parcelas.reduce(
			(acc, curr) => (acc += curr.areaAplicada),
			0
		);

		const saldoAplicar = areaTotalSolicitada - areaTotalAplicada;

		const percent =
			areaTotalSolicitada > 0
				? parseFloat((areaTotalAplicada / areaTotalSolicitada).toFixed(2))
				: 0;

		const percentColor = dictColor(percent);

		return {
			idAp,
			code: apNumber,
			safra,
			ciclo,
			safraCicloOrder,
			farmName,
			farmId,
			cultura,
			dateAp,
			dateApKey,
			endDateAp,
			endDateApKey,
			operation: operationResult,
			areaSolicitada: areaTotalSolicitada,
			areaAplicada: areaTotalAplicada,
			saldoAreaAplicar: saldoAplicar,
			percent,
			percentColor,
			parcelas: sortedParcelas,
			prods: products,
		};
	});

	const getCodeNumber = (code) => {
		const match = String(code || "").match(/\d+/);
		return match ? Number(match[0]) : Number.MAX_SAFE_INTEGER;
	};

	const newSortResult = formatedArr.sort((a, b) => {
		const farmCompare = String(a.farmName || "").localeCompare(
			String(b.farmName || ""),
			"pt-BR",
			{ sensitivity: "base" }
		);

		if (farmCompare !== 0) return farmCompare;

		const dateA = String(a.dateApKey || "");
		const dateB = String(b.dateApKey || "");

		// data mais antiga primeiro
		if (dateA !== dateB) {
			return dateA.localeCompare(dateB);
		}

		const codeA = getCodeNumber(a.code);
		const codeB = getCodeNumber(b.code);

		// dentro da mesma data, AP menor primeiro
		if (codeA !== codeB) {
			return codeA - codeB;
		}

		// fallback caso o número seja igual
		return String(a.code || "").localeCompare(
			String(b.code || ""),
			"pt-BR",
			{ numeric: true, sensitivity: "base" }
		);
	});

	const onlyFarms = newSortResult.map((data) => data.farmName);
	const setFarms = [...new Set(onlyFarms)];

	const response = {
		farms: setFarms,
		data: newSortResult,
	};

	return res.status(200).send(response);
});

router.get("/data-open-apps-only-bio", async (req, res) => {
	console.log('pegando dados das aplicacoes em aberto de biológicos')
	let collection = db.collection('aplicacoes');
	const safra_2023_2024 = "2023/2024"
	const safra_2024_2025 = "2024/2025"
	const safra_2025_2026 = "2025/2026"

	let results = await collection
		.find({
			$or: [{
				"plantations.plantation.harvest_name": safra_2024_2025
			},
			{
				"plantations.plantation.harvest_name": safra_2025_2026
			},
			],
			$and: [{
				"inputs.input.input_type_name": 'Biológico'
			},
			],
			status: "sought",
		}, {
			projection: {
				charge: 0, // Exclude the 'charge' field from the result,
				"inputs.plantations_costs": 0,
				"plantations.plantation.plot": 0,
				"plantations.plantation.geo_points": 0,
			}
		})
		.toArray();
	res.send(results).status(200)
})


router.get("/parcel-applications/:plantioId", isAuth, async (req, res) => {
	try {
		console.log("======================================");
		console.log("ROTA /parcel-applications CHAMADA");
		console.log("params:", req.params);
		console.log("query:", req.query);
		console.log("authorization:", req.headers.authorization);
		console.log("======================================");

		const plantioId = Number(req.params.plantioId);

		console.log("plantioId recebido:", req.params.plantioId);
		console.log("plantioId convertido:", plantioId);
		console.log("tipo:", typeof plantioId);


		if (!plantioId || Number.isNaN(plantioId)) {
			return res.status(400).json({
				error: "plantioId inválido",
			});
		}

		console.log("Buscando aplicações da parcela/plantio:", plantioId);

		const collection = db.collection("aplicacoes");

		const results = await collection
			.find(
				{
					plantations: {
						$elemMatch: {
							"plantation.id": plantioId,
						},
					},
				},
				{
					projection: {
						charge: 0,
						finisher: 0,
						responsible: 0,
						operator: 0,
						mixer: 0,
						input_movimentations: 0,
						equipments: 0,
						"inputs.plantations_costs": 0,
						"plantations.plantation.plot": 0,
						"plantations.plantation.geo_points": 0,
						"plantations.plantation.farm": 0,
					},
				}
			)
			.sort({
				date: -1,
				code: -1,
			})
			.toArray();

		const unitDict = {
			l_ha: "L/ha",
			kg_ha: "Kg/ha",
			un_ha: "Un/ha",
			sc_ha: "Sc/ha",
			l: "L",
			kg: "Kg",
			un: "Un",
		};

		const normalizeDate = (value) => {
			if (!value) return null;
			return String(value).split("T")[0];
		};

		const getCodeNumberSafe = (code) => {
			if (!code) return 0;
			const match = String(code).match(/\d+/);
			return match ? parseInt(match[0], 10) : 0;
		};

		const diffDays = (fromDate, toDate) => {
			if (!fromDate || !toDate) return null;

			const start = new Date(fromDate);
			const end = new Date(toDate);

			if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
				return null;
			}

			const startClean = new Date(
				start.getFullYear(),
				start.getMonth(),
				start.getDate()
			);

			const endClean = new Date(
				end.getFullYear(),
				end.getMonth(),
				end.getDate()
			);

			return Math.floor((endClean - startClean) / 86400000);
		};

		const getStatusLabel = (status) => {
			if (status === "finalized") return "Finalizada";
			if (status === "applied") return "Aplicada";
			if (status === "sought") return "Aberta";
			if (status === "canceled") return "Cancelada";
			return status || "—";
		};

		const formatInput = (input) => {
			const type = input?.input?.input_type_name || "Produto";
			const product = input?.input?.name || "Produto não informado";

			const appliedDoseRaw = input?.applied_dosage_value;
			const soughtDoseRaw = input?.sought_dosage_value;

			const appliedDose =
				appliedDoseRaw === null || appliedDoseRaw === undefined
					? null
					: Number(appliedDoseRaw);

			const soughtDose =
				soughtDoseRaw === null || soughtDoseRaw === undefined
					? null
					: Number(soughtDoseRaw);

			const hasAppliedDose =
				appliedDose !== null && !Number.isNaN(appliedDose) && appliedDose > 0;

			const displayDose = hasAppliedDose ? appliedDose : soughtDose;

			const appliedUnit =
				unitDict[input?.applied_dosage_unit] ||
				unitDict[input?.input?.dosage_unit] ||
				input?.applied_dosage_unit ||
				input?.input?.dosage_unit ||
				"";

			const soughtUnit =
				unitDict[input?.sought_dosage_unit] ||
				unitDict[input?.input?.dosage_unit] ||
				input?.sought_dosage_unit ||
				input?.input?.dosage_unit ||
				"";

			const displayUnit = hasAppliedDose ? appliedUnit : soughtUnit;

			return {
				id: input?.id,
				position: input?.position || 0,

				product,
				type,
				type_id: input?.input?.input_type_id,
				colorChip: getColorChip(type),

				appliedDose,
				appliedUnit,
				soughtDose,
				soughtUnit,

				displayDose,
				displayUnit,
				doseSource: hasAppliedDose ? "applied" : "sought",

				appliedQuantity: input?.applied || 0,
				consumedQuantity: input?.consumed || 0,
				soughtQuantity: input?.sought_quantity || 0,
				soughtQuantityUnit:
					unitDict[input?.sought_quantity_unit] ||
					input?.sought_quantity_unit ||
					"",

				register: input?.input?.register || null,
				manufacturer: input?.input?.manufacturer || null,
				formulation: input?.input?.formulation || null,
				classification: input?.input?.input_classification || null,
			};
		};

		const formatApplication = (ap) => {
			const matchedPlantation =
				ap?.plantations?.find(
					(item) => Number(item?.plantation?.id) === plantioId
				) || null;

			const plantation = matchedPlantation?.plantation || {};

			const operationInput =
				ap?.inputs?.find(
					(input) => input?.input?.input_type_name === "Operação"
				) || null;

			const products = (ap?.inputs || [])
				.map(formatInput)
				.sort((a, b) => Number(a.position || 0) - Number(b.position || 0));

			const applicationDate = normalizeDate(ap?.date);

			const plantingDate =
				normalizeDate(plantation?.date) ||
				normalizeDate(plantation?.activation_date) ||
				normalizeDate(plantation?.planned_date);

			const plannedDate = normalizeDate(plantation?.planned_date);
			const harvestPredictionDate = normalizeDate(
				plantation?.harvest_prediction_date
			);

			const dapOnApplication = diffDays(plantingDate, applicationDate);
			const dapToday = diffDays(plantingDate, new Date());

			let progressForParcel = null;
			let progressPlantationForParcel = null;

			for (const progress of ap?.progresses || []) {
				const matchedProgressPlantation = (progress?.plantations || []).find(
					(plantationProgress) =>
						Number(plantationProgress?.plantation_id) === plantioId
				);

				if (matchedProgressPlantation) {
					progressForParcel = progress;
					progressPlantationForParcel = matchedProgressPlantation;
					break;
				}
			}

			const hasProgressForParcel = !!progressForParcel;

			const effectiveStatus = (() => {
				if (ap?.status === "finalized") return "finalized";
				if (ap?.status === "canceled") return "canceled";
				if (hasProgressForParcel) return "applied";
				return ap?.status;
			})();


			console.log("DEBUG AP STATUS", {
				code: ap?.code,
				id: ap?.id,
				plantioId,
				rawStatus: ap?.status,
				hasProgressForParcel,
				progressId: progressForParcel?.id || null,
				effectiveStatus,
				statusLabel: getStatusLabel(effectiveStatus),
				closedDate: ap?.closed_date,
			});

			return {
				id: ap?.id,
				mongoId: ap?._id,
				code: ap?.code,
				codeNumber: getCodeNumberSafe(ap?.code),

				status: effectiveStatus,
				originalStatus: ap?.status,
				statusLabel: getStatusLabel(effectiveStatus),

				date: applicationDate,
				endDate: normalizeDate(ap?.end_date),
				closedDate: normalizeDate(ap?.closed_date),
				createdAt: ap?.created_at,
				updatedAt: ap?.updated_at,

				operation: operationInput?.input?.name?.trim() || "Sem operação",
				operationType: ap?.operation_type || null,
				observations: ap?.observations || "",

				parcel: {
					plantioId,
					name: plantation?.name || null,
					farmName: plantation?.farm_name || null,

					area: plantation?.area || null,
					soughtArea: matchedPlantation?.sought_area || 0,
					appliedArea: matchedPlantation?.applied_area || 0,

					culture:
						plantation?.culture_name ||
						plantation?.planned_culture_name ||
						"",

					variety:
						plantation?.variety_name ||
						plantation?.planned_variety_name ||
						"",

					safra: plantation?.harvest_name || null,
					ciclo: plantation?.cycle || null,

					plantingDate,
					plannedDate,
					activationDate: normalizeDate(plantation?.activation_date),
					harvestPredictionDate,

					dapOnApplication,
					dapToday,
				},

				progress: progressForParcel
					? {
						id: progressForParcel?.id,
						date: progressForParcel?.date,

						area:
							progressPlantationForParcel?.area ??
							matchedPlantation?.applied_area ??
							matchedPlantation?.sought_area ??
							progressForParcel?.area ??
							null,

						totalArea: progressForParcel?.area ?? null,

						equipment: progressForParcel?.equipment?.name || null,
						equipmentType: progressForParcel?.equipment?.type || null,
					}
					: null,

				products,
				totalProducts: products.length,
			};
		};

		const applications = results
			.map(formatApplication)
			.sort((a, b) => {
				const dateA = new Date(a.date || 0);
				const dateB = new Date(b.date || 0);

				if (dateA.getTime() !== dateB.getTime()) {
					return dateB - dateA;
				}

				return b.codeNumber - a.codeNumber;
			});

		const applicationsByDateMap = {};

		applications.forEach((ap) => {
			const key = ap.date || "Sem data";

			if (!applicationsByDateMap[key]) {
				applicationsByDateMap[key] = {
					date: key,
					applications: [],
				};
			}

			applicationsByDateMap[key].applications.push(ap);
		});

		const applicationsByDate = Object.values(applicationsByDateMap).sort(
			(a, b) => new Date(b.date || 0) - new Date(a.date || 0)
		);

		const firstApplication = applications[0] || null;

		const totals = applications.reduce(
			(acc, ap) => {
				if (ap.status === "finalized") acc.finalized += 1;
				if (ap.status === "applied") acc.applied += 1;
				if (ap.status === "sought") acc.open += 1;
				if (ap.status === "canceled") acc.canceled += 1;

				acc.products += ap.totalProducts || 0;

				return acc;
			},
			{
				total: applications.length,
				open: 0,
				applied: 0,
				finalized: 0,
				canceled: 0,
				products: 0,
			}
		);

		return res.status(200).json({
			plantioId,
			total: applications.length,
			totals,
			parcel: firstApplication?.parcel || null,
			applications,
			applicationsByDate,
		});
	} catch (error) {
		console.log("Erro em /parcel-applications/:plantioId:", error);

		return res.status(500).json({
			error: "Erro ao buscar aplicações da parcela",
			detail: error.message,
		});
	}
});


// This section will help you get a single record by id
router.get("/:id", async (req, res) => {
	let collection = await db.collection("records");
	let query = {
		_id: new ObjectId(req.params.id)
	};
	let result = await collection.findOne(query);

	if (!result) res.send("Not found").status(404);
	else res.send(result).status(200);
});

// This section will help you create a new record.
router.post("/", async (req, res) => {
	let newDocument = {
		name: req.body.name,
		position: req.body.position,
		level: req.body.level
	};
	let collection = await db.collection("records");
	let result = await collection.insertOne(newDocument);
	res.send(result).status(204);
});

// This section will help you update a record by id.
router.patch("/:id", async (req, res) => {
	const query = {
		_id: new ObjectId(req.params.id)
	};
	const updates = {
		$set: {
			name: req.body.name,
			position: req.body.position,
			level: req.body.level
		}
	};

	let collection = await db.collection("records");
	let result = await collection.updateOne(query, updates);

	res.send(result).status(200);
});

// This section will help you delete a record
router.delete("/:id", async (req, res) => {
	const query = {
		_id: new ObjectId(req.params.id)
	};

	const collection = db.collection("records");
	let result = await collection.deleteOne(query);

	res.send(result).status(200);
});

export default router;