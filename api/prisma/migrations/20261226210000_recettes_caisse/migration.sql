-- CreateTable
CREATE TABLE "Plat" (
    "id" SERIAL NOT NULL,
    "nom" TEXT NOT NULL,
    "categorie" TEXT NOT NULL,
    "prixCentimes" INTEGER NOT NULL,
    "portions" INTEGER NOT NULL DEFAULT 1,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Plat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecetteIngredient" (
    "id" SERIAL NOT NULL,
    "platId" INTEGER NOT NULL,
    "produitId" INTEGER NOT NULL,
    "quantite" DOUBLE PRECISION NOT NULL,
    "unite" TEXT NOT NULL,

    CONSTRAINT "RecetteIngredient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Vente" (
    "id" SERIAL NOT NULL,
    "sousTotalCentimes" INTEGER NOT NULL,
    "remiseCentimes" INTEGER NOT NULL DEFAULT 0,
    "totalCentimes" INTEGER NOT NULL,
    "moyenPaiement" TEXT NOT NULL,
    "caissierId" INTEGER NOT NULL,
    "clotureId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Vente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LigneVente" (
    "id" SERIAL NOT NULL,
    "venteId" INTEGER NOT NULL,
    "platId" INTEGER NOT NULL,
    "quantite" INTEGER NOT NULL,
    "prixUnitaireCentimes" INTEGER NOT NULL,
    "coutUnitaireCentimes" INTEGER NOT NULL,

    CONSTRAINT "LigneVente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Cloture" (
    "id" SERIAL NOT NULL,
    "jour" TEXT NOT NULL,
    "nbVentes" INTEGER NOT NULL,
    "totalAttenduCentimes" INTEGER NOT NULL,
    "totalCompteCentimes" INTEGER NOT NULL,
    "ecartCentimes" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Cloture_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Plat_nom_key" ON "Plat"("nom");

-- CreateIndex
CREATE UNIQUE INDEX "RecetteIngredient_platId_produitId_key" ON "RecetteIngredient"("platId", "produitId");

-- CreateIndex
CREATE UNIQUE INDEX "Cloture_jour_key" ON "Cloture"("jour");

-- AddForeignKey
ALTER TABLE "RecetteIngredient" ADD CONSTRAINT "RecetteIngredient_platId_fkey" FOREIGN KEY ("platId") REFERENCES "Plat"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecetteIngredient" ADD CONSTRAINT "RecetteIngredient_produitId_fkey" FOREIGN KEY ("produitId") REFERENCES "Produit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Vente" ADD CONSTRAINT "Vente_clotureId_fkey" FOREIGN KEY ("clotureId") REFERENCES "Cloture"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneVente" ADD CONSTRAINT "LigneVente_venteId_fkey" FOREIGN KEY ("venteId") REFERENCES "Vente"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneVente" ADD CONSTRAINT "LigneVente_platId_fkey" FOREIGN KEY ("platId") REFERENCES "Plat"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
