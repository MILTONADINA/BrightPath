//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_dataset_capacity_dto.g.dart';

/// SyncDatasetCapacityDto
///
/// Properties:
/// * [maxRows] - Row bound per collection
/// * [maxBytes] - Byte bound; null while the profile has not decided one
@BuiltValue()
abstract class SyncDatasetCapacityDto
    implements Built<SyncDatasetCapacityDto, SyncDatasetCapacityDtoBuilder> {
  /// Row bound per collection
  @BuiltValueField(wireName: r'max_rows')
  BuiltMap<String, int> get maxRows;

  /// Byte bound; null while the profile has not decided one
  @BuiltValueField(wireName: r'max_bytes')
  num? get maxBytes;

  SyncDatasetCapacityDto._();

  factory SyncDatasetCapacityDto([
    void updates(SyncDatasetCapacityDtoBuilder b),
  ]) = _$SyncDatasetCapacityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncDatasetCapacityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncDatasetCapacityDto> get serializer =>
      _$SyncDatasetCapacityDtoSerializer();
}

class _$SyncDatasetCapacityDtoSerializer
    implements PrimitiveSerializer<SyncDatasetCapacityDto> {
  @override
  final Iterable<Type> types = const [
    SyncDatasetCapacityDto,
    _$SyncDatasetCapacityDto,
  ];

  @override
  final String wireName = r'SyncDatasetCapacityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncDatasetCapacityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'max_rows';
    yield serializers.serialize(
      object.maxRows,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType(int),
      ]),
    );
    yield r'max_bytes';
    yield object.maxBytes == null
        ? null
        : serializers.serialize(
            object.maxBytes,
            specifiedType: const FullType.nullable(num),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncDatasetCapacityDto object, {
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
    required SyncDatasetCapacityDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'max_rows':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType(int),
                    ]),
                  )
                  as BuiltMap<String, int>;
          result.maxRows.replace(valueDes);
          break;
        case r'max_bytes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.maxBytes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncDatasetCapacityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncDatasetCapacityDtoBuilder();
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
