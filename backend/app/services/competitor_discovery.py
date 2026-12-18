"""Competitor discovery service: live Tavily web search with curated category fallback."""

from __future__ import annotations

import logging
import os
import re
from typing import Iterable

import httpx

from app.api.schemas import CompetitorPriceDTO

logger = logging.getLogger(__name__)

_TAVILY_SEARCH_URL = "https://api.tavily.com/search"
_USD_PRICE_RE = re.compile(r"\$\s*(\d{1,4}(?:,\d{3})*(?:\.\d{1,2})?)")

CURATED_DISCOVERY_POOL: dict[str, list[dict[str, float | str]]] = {
    "food-beverage": [
        {"name": "Kettle & Stone RTD", "price": 17.49},
        {"name": "Highland Cold Press", "price": 22.99},
        {"name": "Oasis Brew Bottles", "price": 19.99},
        {"name": "Cairo Coffee Lab", "price": 15.99},
        {"name": "Northwind Concentrate", "price": 26.00},
    ],
    "beauty-skincare": [
        {"name": "Aurelia C20 Drops", "price": 42.00},
        {"name": "Petal & Proof Serum", "price": 36.00},
        {"name": "Lucent Skin Lab", "price": 49.00},
        {"name": "Ode Botanica C", "price": 55.00},
        {"name": "Clearwave Vitamin C", "price": 29.00},
    ],
    "home-kitchen": [
        {"name": "Ironwood Heritage", "price": 129.00},
        {"name": "Bramble Enamelware", "price": 175.00},
        {"name": "Norden Cast Co.", "price": 229.00},
        {"name": "Vireo Cookware", "price": 189.00},
        {"name": "Laurent Cocotte", "price": 310.00},
    ],
    "wellness-supplements": [
        {"name": "VitalCore Daily Blend", "price": 34.00},
        {"name": "PurePeak Nutrition", "price": 42.00},
        {"name": "Verdant Greens Co.", "price": 48.00},
        {"name": "Solstice Wellness", "price": 39.99},
        {"name": "Baseline BioLab", "price": 54.00},
    ],
    "apparel": [
        {"name": "Loom & Field Basics", "price": 48.00},
        {"name": "Harbor Knitwear", "price": 68.00},
        {"name": "Northline Atelier", "price": 84.00},
        {"name": "Cove Everyday Wear", "price": 56.00},
        {"name": "Foundry Essentials", "price": 75.00},
    ],
    "pet": [
        {"name": "Paws & Pantry Treats", "price": 24.99},
        {"name": "Meadow Hound Nutrition", "price": 32.00},
        {"name": "Kindred Pet Wellness", "price": 38.00},
        {"name": "Tailored Bowl Co.", "price": 29.50},
        {"name": "HappyTrail Pet Care", "price": 44.00},
    ],
    "default": [
        {"name": "Category Leader", "price": 39.00},
        {"name": "Value Challenger", "price": 24.00},
        {"name": "Premium Incumbent", "price": 59.00},
        {"name": "DTC Upstart", "price": 34.00},
        {"name": "Direct Benchmark", "price": 45.00},
    ],
}

_DRIVER_MULTIPLIER: dict[str, float] = {
    "value": 0.90,
    "quality": 1.00,
    "prestige": 1.15,
}


def _clean_title(title: str) -> str:
    cleaned = re.split(r"\s*[\|\-–—:]\s*", title.strip())[0].strip()
    cleaned = re.sub(r"\s+", " ", cleaned)
    return cleaned[:60] if cleaned else "Direct Competitor"


def _extract_priced_competitors(results: Iterable[dict]) -> list[CompetitorPriceDTO]:
    found: list[CompetitorPriceDTO] = []
    seen_names: set[str] = set()
    for item in results:
        title = str(item.get("title") or "").strip()
        content = str(item.get("content") or "")
        text = f"{title} {content}"
        matches = _USD_PRICE_RE.findall(text)
        if not matches:
            continue
        chosen_price: float | None = None
        for raw_price in matches:
            try:
                val = float(raw_price.replace(",", ""))
            except ValueError:
                continue
            if 2.0 <= val <= 2500.0:
                chosen_price = round(val, 2)
                break
        if chosen_price is None:
            continue
        name = _clean_title(title)
        key = name.casefold()
        if not name or key in seen_names:
            continue
        seen_names.add(key)
        found.append(CompetitorPriceDTO(name=name, price=chosen_price))
        if len(found) == 5:
            break
    return found


def _curated_fallback(category: str, value_driver: str) -> list[CompetitorPriceDTO]:
    pool = CURATED_DISCOVERY_POOL.get(category) or CURATED_DISCOVERY_POOL["default"]
    mult = _DRIVER_MULTIPLIER.get(value_driver, 1.0)
    return [
        CompetitorPriceDTO(
            name=str(item["name"]),
            price=round(float(item["price"]) * mult, 2),
        )
        for item in pool[:5]
    ]


def discover_competitors(
    *,
    name: str,
    category: str,
    value_driver: str = "quality",
    language: str = "en",
) -> list[CompetitorPriceDTO]:
    """Return 3-5 direct competitor listings via Tavily search when configured, else curated fallback."""
    del language  # Reserved for future regional query specialization.
    api_key = os.getenv("TAVILY_API_KEY", "").strip()
    if api_key:
        query = f"{name} {category.replace('-', ' ')} DTC brand price USD"
        try:
            with httpx.Client(timeout=10.0) as client:
                response = client.post(
                    _TAVILY_SEARCH_URL,
                    json={
                        "api_key": api_key,
                        "query": query,
                        "search_depth": "basic",
                        "max_results": 8,
                    },
                )
                response.raise_for_status()
                payload = response.json()
            extracted = _extract_priced_competitors(payload.get("results", []))
            if len(extracted) >= 3:
                return extracted[:5]
            logger.info(
                "Tavily returned only %d priced competitors for %r; falling back to curated pool",
                len(extracted),
                name,
            )
        except Exception as error:
            logger.warning(
                "Tavily competitor discovery failed (%s); using curated fallback",
                type(error).__name__,
            )

    return _curated_fallback(category, value_driver)
