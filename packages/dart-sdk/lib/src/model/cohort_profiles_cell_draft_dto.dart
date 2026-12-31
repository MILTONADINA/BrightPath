//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/cohort_profiles_cell_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_profiles_cell_draft_dto.g.dart';

/// CohortProfilesCellDraftDto
///
/// Properties:
/// * [intentId] - Stable intent id; a replay with a different body is refused
/// * [profileKey]
/// * [reason] - Why this cell set is proposed
/// * [cells] - The whole cell set of the next version
@BuiltValue()
abstract class CohortProfilesCellDraftDto
    implements
        Built<CohortProfilesCellDraftDto, CohortProfilesCellDraftDtoBuilder> {
  /// Stable intent id; a replay with a different body is refused
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'profile_key')
  String get profileKey;

  /// Why this cell set is proposed
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// The whole cell set of the next version
  @BuiltValueField(wireName: r'cells')
  BuiltList<CohortProfilesCellDto> get cells;

  CohortProfilesCellDraftDto._();

  factory CohortProfilesCellDraftDto(
          [void updates(CohortProfilesCellDraftDtoBuilder b)]) =
      _$CohortProfilesCellDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortProfilesCellDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortProfilesCellDraftDto> get serializer =>
      _$CohortProfilesCellDraftDtoSerializer();
}

class _$CohortProfilesCellDraftDtoSerializer
    implements PrimitiveSerializer<CohortProfilesCellDraftDto> {
  @override
  final Iterable<Type> types = const [
    CohortProfilesCellDraftDto,
    _$CohortProfilesCellDraftDto
  ];

  @override
  final String wireName = r'CohortProfilesCellDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortProfilesCellDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'profile_key';
    yield serializers.serialize(
      object.profileKey,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'cells';
    yield serializers.serialize(
      object.cells,
      specifiedType:
          const FullType(BuiltList, [FullType(CohortProfilesCellDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortProfilesCellDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CohortProfilesCellDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'profile_key':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.profileKey = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'cells':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(CohortProfilesCellDto)]),
          ) as BuiltList<CohortProfilesCellDto>;
          result.cells.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortProfilesCellDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortProfilesCellDraftDtoBuilder();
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
