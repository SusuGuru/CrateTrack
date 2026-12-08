CREATE UNIQUE INDEX "FarmerAllocation_one_active_crate"
  ON "FarmerAllocation" ("organizationId", "crateId") WHERE "returnedEventId" IS NULL;

ALTER TABLE "Crate" ADD CONSTRAINT "Crate_one_custodian"
  CHECK (("custodianId" IS NULL) <> ("farmerId" IS NULL));
ALTER TABLE "Movement" ADD CONSTRAINT "Movement_one_destination_custodian"
  CHECK (("toCustodianId" IS NULL) <> ("toFarmerId" IS NULL));
ALTER TABLE "FarmerAllocation" ADD CONSTRAINT "FarmerAllocation_return_evidence"
  CHECK (("returnedEventId" IS NULL) = ("returnedScanId" IS NULL));
ALTER TABLE "Observation" ADD CONSTRAINT "Observation_one_context"
  CHECK ((("farmerId" IS NULL) = ("farmerAction" IS NULL)) AND ("farmerId" IS NULL OR "shipmentId" IS NULL));

ALTER TABLE "Observation" ADD CONSTRAINT "Observation_farmer_fk"
  FOREIGN KEY ("organizationId", "farmerId") REFERENCES "Farmer" ("organizationId", "id");
ALTER TABLE "Observation" ADD CONSTRAINT "Observation_farmer_evidence_key"
  UNIQUE ("organizationId", "farmerId", "crateId", "id");
ALTER TABLE "FarmerAllocation"
  ADD CONSTRAINT "FarmerAllocation_issue_scan_fk" FOREIGN KEY ("organizationId", "farmerId", "crateId", "issuedScanId")
    REFERENCES "Observation" ("organizationId", "farmerId", "crateId", "id"),
  ADD CONSTRAINT "FarmerAllocation_return_scan_fk" FOREIGN KEY ("organizationId", "farmerId", "crateId", "returnedScanId")
    REFERENCES "Observation" ("organizationId", "farmerId", "crateId", "id");
ALTER TABLE "FarmerEvent"
  ADD CONSTRAINT "FarmerEvent_supervisor_fk" FOREIGN KEY ("organizationId", "supervisorId") REFERENCES "User" ("organizationId", "id"),
  ADD CONSTRAINT "FarmerEvent_site_fk" FOREIGN KEY ("organizationId", "siteId") REFERENCES "Location" ("organizationId", "id"),
  ADD CONSTRAINT "FarmerEvent_organization_event_key" UNIQUE ("organizationId", "id");
ALTER TABLE "FarmerCase" ADD CONSTRAINT "FarmerCase_actor_fk"
  FOREIGN KEY ("organizationId", "actorId") REFERENCES "User" ("organizationId", "id");
ALTER TABLE "Movement"
  ADD CONSTRAINT "Movement_from_farmer_fk" FOREIGN KEY ("organizationId", "fromFarmerId") REFERENCES "Farmer" ("organizationId", "id"),
  ADD CONSTRAINT "Movement_to_farmer_fk" FOREIGN KEY ("organizationId", "toFarmerId") REFERENCES "Farmer" ("organizationId", "id"),
  ADD CONSTRAINT "Movement_farmer_event_fk" FOREIGN KEY ("organizationId", "farmerEventId") REFERENCES "FarmerEvent" ("organizationId", "id");

-- Both custody paths serialize through the crate row.
CREATE FUNCTION cratetrack_guard_shipping_farmer() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE current_farmer text;
BEGIN
  IF NEW."active" THEN
    SELECT "farmerId" INTO current_farmer FROM "Crate" WHERE "id" = NEW."crateId" FOR UPDATE;
    IF current_farmer IS NOT NULL THEN
      RAISE EXCEPTION 'Crate is allocated to a farmer' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "ShipmentItem_farmer_exclusive" BEFORE INSERT OR UPDATE ON "ShipmentItem"
  FOR EACH ROW EXECUTE FUNCTION cratetrack_guard_shipping_farmer();

CREATE FUNCTION cratetrack_guard_farmer_shipping() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."farmerId" IS NOT NULL AND EXISTS (
    SELECT 1 FROM "ShipmentItem" WHERE "crateId" = NEW."id" AND "active"
  ) THEN
    RAISE EXCEPTION 'Crate is on an active shipment' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "Crate_shipping_exclusive" BEFORE UPDATE OF "farmerId" ON "Crate"
  FOR EACH ROW EXECUTE FUNCTION cratetrack_guard_farmer_shipping();

CREATE FUNCTION cratetrack_check_farmer_allocation() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE crate_key text;
DECLARE current_farmer text;
DECLARE allocated_farmer text;
BEGIN
  IF TG_TABLE_NAME = 'Crate' THEN
    crate_key := NEW."id";
  ELSE
    crate_key := NEW."crateId";
  END IF;
  SELECT "farmerId" INTO current_farmer FROM "Crate" WHERE "id" = crate_key;
  SELECT "farmerId" INTO allocated_farmer FROM "FarmerAllocation"
    WHERE "crateId" = crate_key AND "returnedEventId" IS NULL;
  IF current_farmer IS DISTINCT FROM allocated_farmer THEN
    RAISE EXCEPTION 'Current farmer must match active allocation' USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$$;
CREATE CONSTRAINT TRIGGER "Crate_farmer_projection" AFTER INSERT OR UPDATE OF "farmerId" ON "Crate"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION cratetrack_check_farmer_allocation();
CREATE CONSTRAINT TRIGGER "FarmerAllocation_projection" AFTER INSERT OR UPDATE ON "FarmerAllocation"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION cratetrack_check_farmer_allocation();
CREATE TRIGGER "FarmerEvent_append_only" BEFORE UPDATE OR DELETE OR TRUNCATE ON "FarmerEvent"
  FOR EACH STATEMENT EXECUTE FUNCTION cratetrack_append_only();
CREATE TRIGGER "FarmerCase_evidence_append_only" BEFORE UPDATE OR DELETE OR TRUNCATE ON "FarmerCase"
  FOR EACH STATEMENT EXECUTE FUNCTION cratetrack_append_only();

CREATE FUNCTION cratetrack_protect_farmer_allocation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' OR OLD."returnedEventId" IS NOT NULL OR
    (OLD."id", OLD."organizationId", OLD."farmerId", OLD."crateId", OLD."issuedEventId", OLD."issuedScanId")
      IS DISTINCT FROM (NEW."id", NEW."organizationId", NEW."farmerId", NEW."crateId", NEW."issuedEventId", NEW."issuedScanId") THEN
    RAISE EXCEPTION 'Farmer allocation evidence cannot be changed';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "FarmerAllocation_immutable_issue" BEFORE UPDATE OR DELETE ON "FarmerAllocation"
  FOR EACH ROW EXECUTE FUNCTION cratetrack_protect_farmer_allocation();
CREATE TRIGGER "FarmerAllocation_no_truncate" BEFORE TRUNCATE ON "FarmerAllocation"
  FOR EACH STATEMENT EXECUTE FUNCTION cratetrack_append_only();
