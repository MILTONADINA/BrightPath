//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/sync_dataset_descriptor_dto.dart';
import 'package:brightpath_api/src/model/sync_dataset_preload_collections_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_dataset_preload_page_dto.g.dart';

/// SyncDatasetPreloadPageDto
///
/// Properties:
/// * [dataset]
/// * [page]
/// * [collections]
/// * [nextCursor] - Null on the last page
@BuiltValue()
abstract class SyncDatasetPreloadPageDto
    implements
        Built<SyncDatasetPreloadPageDto, SyncDatasetPreloadPageDtoBuilder> {
  @BuiltValueField(wireName: r'dataset')
  SyncDatasetDescriptorDto get dataset;

  @BuiltValueField(wireName: r'page')
  num get page;

  @BuiltValueField(wireName: r'collections')
  SyncDatasetPreloadCollectionsDto get collections;

  /// Null on the last page
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  SyncDatasetPreloadPageDto._();

  factory SyncDatasetPreloadPageDto([
    void updates(SyncDatasetPreloadPageDtoBuilder b),
  ]) = _$SyncDatasetPreloadPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncDatasetPreloadPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncDatasetPreloadPageDto> get serializer =>
      _$SyncDatasetPreloadPageDtoSerializer();
}

class _$SyncDatasetPreloadPageDtoSerializer
    implements PrimitiveSerializer<SyncDatasetPreloadPageDto> {
  @override
  final Iterable<Type> types = const [
    SyncDatasetPreloadPageDto,
    _$SyncDatasetPreloadPageDto,
  ];

  @override
  final String wireName = r'SyncDatasetPreloadPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncDatasetPreloadPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'dataset';
    yield serializers.serialize(
      object.dataset,
      specifiedType: const FullType(SyncDatasetDescriptorDto),
    );
    yield r'page';
    yield serializers.serialize(
      object.page,
      specifiedType: const FullType(num),
    );
    yield r'collections';
    yield serializers.serialize(
      object.collections,
      specifiedType: const FullType(SyncDatasetPreloadCollectionsDto),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncDatasetPreloadPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required SyncDatasetPreloadPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'dataset':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(SyncDatasetDescriptorDto),
                  )
                  as SyncDatasetDescriptorDto;
          result.dataset.replace(valueDes);
          break;
        case r'page':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.page = valueDes;
          break;
        case r'collections':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SyncDatasetPreloadCollectionsDto,
                    ),
                  )
                  as SyncDatasetPreloadCollectionsDto;
          result.collections.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncDatasetPreloadPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncDatasetPreloadPageDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
