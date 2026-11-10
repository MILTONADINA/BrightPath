//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'complete_in_kind_dto.g.dart';

/// CompleteInKindDto
///
/// Properties:
/// * [intentId] - Client intent identifier for idempotent replay
/// * [evidenceReference] - Independent evidence reference for the custody handover
/// * [custodyOutcome] - Custody actually confirmed by the evidence
/// * [expectedVersion] - Acceptance version the caller last saw (compare-and-swap)
@BuiltValue()
abstract class CompleteInKindDto
    implements Built<CompleteInKindDto, CompleteInKindDtoBuilder> {
  /// Client intent identifier for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Independent evidence reference for the custody handover
  @BuiltValueField(wireName: r'evidence_reference')
  String get evidenceReference;

  /// Custody actually confirmed by the evidence
  @BuiltValueField(wireName: r'custody_outcome')
  CompleteInKindDtoCustodyOutcomeEnum get custodyOutcome;
  // enum custodyOutcomeEnum {  received,  partially_received,  };

  /// Acceptance version the caller last saw (compare-and-swap)
  @BuiltValueField(wireName: r'expected_version')
  num? get expectedVersion;

  CompleteInKindDto._();

  factory CompleteInKindDto([void updates(CompleteInKindDtoBuilder b)]) =
      _$CompleteInKindDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CompleteInKindDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CompleteInKindDto> get serializer =>
      _$CompleteInKindDtoSerializer();
}

class _$CompleteInKindDtoSerializer
    implements PrimitiveSerializer<CompleteInKindDto> {
  @override
  final Iterable<Type> types = const [CompleteInKindDto, _$CompleteInKindDto];

  @override
  final String wireName = r'CompleteInKindDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CompleteInKindDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'evidence_reference';
    yield serializers.serialize(
      object.evidenceReference,
      specifiedType: const FullType(String),
    );
    yield r'custody_outcome';
    yield serializers.serialize(
      object.custodyOutcome,
      specifiedType: const FullType(CompleteInKindDtoCustodyOutcomeEnum),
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
    CompleteInKindDto object, {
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
    required CompleteInKindDtoBuilder result,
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
        case r'evidence_reference':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceReference = valueDes;
          break;
        case r'custody_outcome':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CompleteInKindDtoCustodyOutcomeEnum),
          ) as CompleteInKindDtoCustodyOutcomeEnum;
          result.custodyOutcome = valueDes;
          break;
        case r'expected_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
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
  CompleteInKindDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CompleteInKindDtoBuilder();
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

class CompleteInKindDtoCustodyOutcomeEnum extends EnumClass {
  /// Custody actually confirmed by the evidence
  @BuiltValueEnumConst(wireName: r'received')
  static const CompleteInKindDtoCustodyOutcomeEnum received =
      _$completeInKindDtoCustodyOutcomeEnum_received;

  /// Custody actually confirmed by the evidence
  @BuiltValueEnumConst(wireName: r'partially_received')
  static const CompleteInKindDtoCustodyOutcomeEnum partiallyReceived =
      _$completeInKindDtoCustodyOutcomeEnum_partiallyReceived;

  static Serializer<CompleteInKindDtoCustodyOutcomeEnum> get serializer =>
      _$completeInKindDtoCustodyOutcomeEnumSerializer;

  const CompleteInKindDtoCustodyOutcomeEnum._(String name) : super(name);

  static BuiltSet<CompleteInKindDtoCustodyOutcomeEnum> get values =>
      _$completeInKindDtoCustodyOutcomeEnumValues;
  static CompleteInKindDtoCustodyOutcomeEnum valueOf(String name) =>
      _$completeInKindDtoCustodyOutcomeEnumValueOf(name);
}
