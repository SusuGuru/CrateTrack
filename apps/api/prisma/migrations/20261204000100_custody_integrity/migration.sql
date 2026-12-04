CREATE UNIQUE INDEX "ShipmentItem_one_active_crate"
  ON "ShipmentItem" ("organizationId", "crateId") WHERE "active";

ALTER TABLE "ShipmentItem" ADD CONSTRAINT "ShipmentItem_receipt_integrity"
  CHECK (("receivedAt" IS NULL) = ("batchId" IS NULL) AND NOT ("active" AND "receivedAt" IS NOT NULL));
ALTER TABLE "Shipment" ADD CONSTRAINT "Shipment_distinct_sites" CHECK ("originId" <> "destinationId");
ALTER TABLE "Crate" ADD CONSTRAINT "Crate_nonnegative_tare" CHECK ("tareKg" >= 0);

ALTER TABLE "Movement"
  ADD CONSTRAINT "Movement_crate_fk" FOREIGN KEY ("organizationId", "crateId") REFERENCES "Crate" ("organizationId", "id"),
  ADD CONSTRAINT "Movement_shipment_fk" FOREIGN KEY ("organizationId", "shipmentId") REFERENCES "Shipment" ("organizationId", "id"),
  ADD CONSTRAINT "Movement_actor_fk" FOREIGN KEY ("organizationId", "actorId") REFERENCES "User" ("organizationId", "id"),
  ADD CONSTRAINT "Movement_from_location_fk" FOREIGN KEY ("organizationId", "fromLocationId") REFERENCES "Location" ("organizationId", "id"),
  ADD CONSTRAINT "Movement_to_location_fk" FOREIGN KEY ("organizationId", "toLocationId") REFERENCES "Location" ("organizationId", "id"),
  ADD CONSTRAINT "Movement_from_custodian_fk" FOREIGN KEY ("organizationId", "fromCustodianId") REFERENCES "User" ("organizationId", "id"),
  ADD CONSTRAINT "Movement_to_custodian_fk" FOREIGN KEY ("organizationId", "toCustodianId") REFERENCES "User" ("organizationId", "id");
ALTER TABLE "Observation"
  ADD CONSTRAINT "Observation_crate_fk" FOREIGN KEY ("organizationId", "crateId") REFERENCES "Crate" ("organizationId", "id"),
  ADD CONSTRAINT "Observation_shipment_fk" FOREIGN KEY ("organizationId", "shipmentId") REFERENCES "Shipment" ("organizationId", "id"),
  ADD CONSTRAINT "Observation_actor_fk" FOREIGN KEY ("organizationId", "actorId") REFERENCES "User" ("organizationId", "id"),
  ADD CONSTRAINT "Observation_location_fk" FOREIGN KEY ("organizationId", "locationId") REFERENCES "Location" ("organizationId", "id");
ALTER TABLE "ReceiptBatch" ADD CONSTRAINT "ReceiptBatch_actor_fk"
  FOREIGN KEY ("organizationId", "actorId") REFERENCES "User" ("organizationId", "id");
ALTER TABLE "ExceptionCase" ADD CONSTRAINT "ExceptionCase_actor_fk"
  FOREIGN KEY ("organizationId", "actorId") REFERENCES "User" ("organizationId", "id");
ALTER TABLE "Audit"
  ADD CONSTRAINT "Audit_actor_fk" FOREIGN KEY ("organizationId", "actorId") REFERENCES "User" ("organizationId", "id"),
  ADD CONSTRAINT "Audit_location_fk" FOREIGN KEY ("organizationId", "locationId") REFERENCES "Location" ("organizationId", "id");
ALTER TABLE "Command" ADD CONSTRAINT "Command_actor_fk"
  FOREIGN KEY ("organizationId", "actorId") REFERENCES "User" ("organizationId", "id");

CREATE FUNCTION cratetrack_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% records are append-only', TG_TABLE_NAME;
END;
$$;
CREATE TRIGGER "Movement_append_only" BEFORE UPDATE OR DELETE OR TRUNCATE ON "Movement"
  FOR EACH STATEMENT EXECUTE FUNCTION cratetrack_append_only();
CREATE TRIGGER "Audit_append_only" BEFORE UPDATE OR DELETE OR TRUNCATE ON "Audit"
  FOR EACH STATEMENT EXECUTE FUNCTION cratetrack_append_only();

CREATE FUNCTION cratetrack_crate_identity() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (OLD."id", OLD."organizationId", OLD."code", OLD."token") IS DISTINCT FROM
     (NEW."id", NEW."organizationId", NEW."code", NEW."token") THEN
    RAISE EXCEPTION 'Crate identity is permanent';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "Crate_identity_immutable" BEFORE UPDATE ON "Crate"
  FOR EACH ROW EXECUTE FUNCTION cratetrack_crate_identity();
