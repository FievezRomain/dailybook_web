'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ImageSigned } from '@/types/image';
import { fileDownloadKey, type FileDownloadRequest } from '@/shared/api/file-download-contract';
import { getFileDownloadUrls } from '@/shared/api/file-downloads';
import { createAnimal, deleteAnimal, getAnimals, updateAnimal } from '../api/animals-api';
import { deleteAnimalFile, uploadAnimalFile } from '../api/animal-files';
import type { Animal, CreateAnimalInput, UpdateAnimalInput } from '../types/animal';
import { invalidateRewardQueries } from '@/features/rewards/hooks/use-rewards';

export const animalsQueryKey = ['animals'] as const;

async function withPictures(animals: Animal[]): Promise<Animal[]> {
  const requests = animals.flatMap((animal): FileDownloadRequest[] => animal.image ? [{
    fileName: animal.image, resourceType: 'animal', resourceId: animal.id,
  }] : []);
  if (!requests.length) return animals;
  try {
    const urls = await getFileDownloadUrls(requests);
    const expiresAt = Date.now() + 4.5 * 60_000;
    return animals.map((animal) => {
      if (!animal.image) return animal;
      const url = urls.get(fileDownloadKey({ fileName: animal.image, resourceType: 'animal', resourceId: animal.id }));
      return url ? { ...animal, imageSigned: { url, expiresAt } } : animal;
    });
  } catch {
    return animals;
  }
}

export function useAnimalsQuery() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: animalsQueryKey,
    queryFn: async () => withPictures(await getAnimals()),
    staleTime: 60_000,
  });
  const invalidateAnimalsAndRewards = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: animalsQueryKey }),
    invalidateRewardQueries(queryClient),
  ]);
  const create = useMutation({ mutationFn: createAnimal, onSuccess: invalidateAnimalsAndRewards });
  const update = useMutation({
    mutationFn: ({ id, input }: { id: number; input: UpdateAnimalInput }) => updateAnimal(id, input),
    onSuccess: invalidateAnimalsAndRewards,
  });
  const remove = useMutation({ mutationFn: deleteAnimal, onSuccess: () => queryClient.invalidateQueries({ queryKey: animalsQueryKey }) });

  const updateAnimalImage = (id: number, imageSigned: ImageSigned) => {
    queryClient.setQueryData<Animal[]>(animalsQueryKey, (animals) =>
      animals?.map((animal) => animal.id === id ? { ...animal, imageSigned } : animal));
  };

  async function createWithPicture(input: CreateAnimalInput, picture?: File) {
    const created = await create.mutateAsync({ ...input, image: undefined });
    if (picture) {
      const filename = await uploadAnimalFile(picture, 'animal', created.id);
      try {
        await update.mutateAsync({ id: created.id, input: { image: filename } });
      } catch (error) {
        await deleteAnimalFile(filename, 'animal', created.id).catch(() => undefined);
        throw error;
      }
    }
    return created;
  }

  async function updateWithPicture(id: number, input: UpdateAnimalInput, picture?: File) {
    let image = input.image;
    if (!picture) return update.mutateAsync({ id, input: { ...input, image } });
    image = await uploadAnimalFile(picture, 'animal', id);
    try {
      return await update.mutateAsync({ id, input: { ...input, image } });
    } catch (error) {
      await deleteAnimalFile(image, 'animal', id).catch(() => undefined);
      throw error;
    }
  }

  return {
    animals: query.data,
    isLoading: query.isPending,
    isError: query.isError,
    error: query.error,
    createAnimal: createWithPicture,
    updateAnimal: updateWithPicture,
    deleteAnimal: remove.mutateAsync,
    updateAnimalImage,
    refetch: query.refetch,
    isMutating: create.isPending || update.isPending || remove.isPending,
  };
}
