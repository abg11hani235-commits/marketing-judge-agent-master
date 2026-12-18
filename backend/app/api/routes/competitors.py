"""Competitor discovery route."""

from fastapi import APIRouter

from app.api.schemas import DiscoverCompetitorsRequest, DiscoverCompetitorsResponse
from app.services.competitor_discovery import discover_competitors

router = APIRouter(tags=["competitors"])


@router.post("/discover-competitors", response_model=DiscoverCompetitorsResponse)
def discover_competitors_endpoint(
    payload: DiscoverCompetitorsRequest,
) -> DiscoverCompetitorsResponse:
    competitors = discover_competitors(
        name=payload.name,
        category=payload.category,
        value_driver=payload.value_driver,
        language=payload.language,
    )
    return DiscoverCompetitorsResponse(competitors=competitors)
