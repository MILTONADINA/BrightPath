//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'correct_in_kind_dto.g.dart';

/// CorrectInKindDto
///
/// Properties:
/// * [intentId] - Client intent identifier for idempotent replay
/// * [relationshipVersionId] - Current principal-to-alumnus relationship version, re-checked for this transition (FR-003)
/// * [reason] - Why the acceptance is corrected
/// * [custodyOutcome] - The actual custody outcome after the correction
/// * [expectedVersion] - Acceptance version the caller last saw (compare-and-swap)
@BuiltValue()
abstract class CorrectInKindDto
    implements Built<CorrectInKindDto, CorrectInKindDtoBuilder> {
  /// Client intent identifier for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Current principal-to-alumnus relationship version, re-checked for this transition (FR-003)
  @BuiltValueField(wireName: r'relationship_version_id')
  String get relationshipVersionId;

  /// Why the acceptance is corrected
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// The actual custody outcome after the correction
  @BuiltValueField(wireName: r'custody_outcome')
  CorrectInKindDtoCustodyOutcomeEnum get custodyOutcome;
  // enum custodyOutcomeEnum {  received,  partially_received,  not_received,  };

  /// Acceptance version the caller last saw (compare-and-swap)
  @BuiltValueField(wireName: r'expected_version')
  num? get expectedVersion;

  CorrectInKindDto._();

  factory CorrectInKindDto([void updates(CorrectInKindDtoBuilder b)]) =
      _$CorrectInKindDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CorrectInKindDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CorrectInKindDto> get serializer =>
      _$CorrectInKindDtoSerializer();
}

class _$CorrectInKindDtoSerializer
    implements PrimitiveSerializer<CorrectInKindDto> {
  @override
  final Iterable<Type> types = const [CorrectInKindDto, _$CorrectInKindDto];

  @override
  final String wireName = r'CorrectInKindDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CorrectInKindDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'relationship_version_id';
    yield serializers.serialize(
      object.relationshipVersionId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'custody_outcome';
    yield serializers.serialize(
      object.custodyOutcome,
      specifiedType: const FullType(CorrectInKindDtoCustodyOutcomeEnum),
    );
    if (object.expectedVersion != null) {
      yield r'expected_version';
      yield serializers.serialize(
        object.expectedVersion,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CorrectInKindDto object, {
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
    required CorrectInKindDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'relationship_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.relationshipVersionId = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'custody_outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CorrectInKindDtoCustodyOutcomeEnum,
                    ),
                  )
                  as CorrectInKindDtoCustodyOutcomeEnum;
          result.custodyOutcome = valueDes;
          break;
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CorrectInKindDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CorrectInKindDtoBuilder();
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

class CorrectInKindDtoCustodyOutcomeEnum extends EnumClass {
  /// The actual custody outcome after the correction
  @BuiltValueEnumConst(wireName: r'received')
  static const CorrectInKindDtoCustodyOutcomeEnum received =
      _$correctInKindDtoCustodyOutcomeEnum_received;

  /// The actual custody outcome after the correction
  @BuiltValueEnumConst(wireName: r'partially_received')
  static const CorrectInKindDtoCustodyOutcomeEnum partiallyReceived =
      _$correctInKindDtoCustodyOutcomeEnum_partiallyReceived;

  /// The actual custody outcome after the correction
  @BuiltValueEnumConst(wireName: r'not_received')
  static const CorrectInKindDtoCustodyOutcomeEnum notReceived =
      _$correctInKindDtoCustodyOutcomeEnum_notReceived;

  static Serializer<CorrectInKindDtoCustodyOutcomeEnum> get serializer =>
      _$correctInKindDtoCustodyOutcomeEnumSerializer;

  const CorrectInKindDtoCustodyOutcomeEnum._(String name) : super(name);

  static BuiltSet<CorrectInKindDtoCustodyOutcomeEnum> get values =>
      _$correctInKindDtoCustodyOutcomeEnumValues;
  static CorrectInKindDtoCustodyOutcomeEnum valueOf(String name) =>
      _$correctInKindDtoCustodyOutcomeEnumValueOf(name);
}
