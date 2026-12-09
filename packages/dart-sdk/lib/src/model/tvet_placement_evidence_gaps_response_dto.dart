//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tvet_placement_evidence_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_placement_evidence_gaps_response_dto.g.dart';

/// TvetPlacementEvidenceGapsResponseDto
///
/// Properties:
/// * [placementId]
/// * [required_] - False when no published requirement record applies: no evidence is required and items is empty
/// * [evaluatedAt]
/// * [blockingCount]
/// * [versions] - `subject_kind.evidence_class` -> current version; the snapshot approval accepts as evidence_versions
/// * [items]
@BuiltValue()
abstract class TvetPlacementEvidenceGapsResponseDto
    implements
        Built<
          TvetPlacementEvidenceGapsResponseDto,
          TvetPlacementEvidenceGapsResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'placement_id')
  String get placementId;

  /// False when no published requirement record applies: no evidence is required and items is empty
  @BuiltValueField(wireName: r'required')
  bool get required_;

  @BuiltValueField(wireName: r'evaluated_at')
  DateTime get evaluatedAt;

  @BuiltValueField(wireName: r'blocking_count')
  num get blockingCount;

  /// `subject_kind.evidence_class` -> current version; the snapshot approval accepts as evidence_versions
  @BuiltValueField(wireName: r'versions')
  BuiltMap<String, int> get versions;

  @BuiltValueField(wireName: r'items')
  BuiltList<TvetPlacementEvidenceItemDto> get items;

  TvetPlacementEvidenceGapsResponseDto._();

  factory TvetPlacementEvidenceGapsResponseDto([
    void updates(TvetPlacementEvidenceGapsResponseDtoBuilder b),
  ]) = _$TvetPlacementEvidenceGapsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetPlacementEvidenceGapsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetPlacementEvidenceGapsResponseDto> get serializer =>
      _$TvetPlacementEvidenceGapsResponseDtoSerializer();
}

class _$TvetPlacementEvidenceGapsResponseDtoSerializer
    implements PrimitiveSerializer<TvetPlacementEvidenceGapsResponseDto> {
  @override
  final Iterable<Type> types = const [
    TvetPlacementEvidenceGapsResponseDto,
    _$TvetPlacementEvidenceGapsResponseDto,
  ];

  @override
  final String wireName = r'TvetPlacementEvidenceGapsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetPlacementEvidenceGapsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'placement_id';
    yield serializers.serialize(
      object.placementId,
      specifiedType: const FullType(String),
    );
    yield r'required';
    yield serializers.serialize(
      object.required_,
      specifiedType: const FullType(bool),
    );
    yield r'evaluated_at';
    yield serializers.serialize(
      object.evaluatedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'blocking_count';
    yield serializers.serialize(
      object.blockingCount,
      specifiedType: const FullType(num),
    );
    yield r'versions';
    yield serializers.serialize(
      object.versions,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType(int),
      ]),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(TvetPlacementEvidenceItemDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetPlacementEvidenceGapsResponseDto object, {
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
    required TvetPlacementEvidenceGapsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'placement_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.placementId = valueDes;
          break;
        case r'required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.required_ = valueDes;
          break;
        case r'evaluated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.evaluatedAt = valueDes;
          break;
        case r'blocking_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.blockingCount = valueDes;
          break;
        case r'versions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType(int),
                    ]),
                  )
                  as BuiltMap<String, int>;
          result.versions.replace(valueDes);
          break;
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TvetPlacementEvidenceItemDto),
                    ]),
                  )
                  as BuiltList<TvetPlacementEvidenceItemDto>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetPlacementEvidenceGapsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetPlacementEvidenceGapsResponseDtoBuilder();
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
