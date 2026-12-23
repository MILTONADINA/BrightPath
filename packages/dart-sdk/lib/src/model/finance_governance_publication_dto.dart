//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_governance_publication_dto.g.dart';

/// FinanceGovernancePublicationDto
///
/// Properties:
/// * [organizationId]
/// * [intentId]
/// * [draftId]
/// * [expectedPreviousId]
/// * [eventKind]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [reason]
/// * [evidenceRef]
/// * [provenanceRef]
@BuiltValue()
abstract class FinanceGovernancePublicationDto
    implements
        Built<FinanceGovernancePublicationDto,
            FinanceGovernancePublicationDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'draft_id')
  String get draftId;

  @BuiltValueField(wireName: r'expected_previous_id')
  String? get expectedPreviousId;

  @BuiltValueField(wireName: r'event_kind')
  FinanceGovernancePublicationDtoEventKindEnum get eventKind;
  // enum eventKindEnum {  PUBLISH,  RETIRE,  };

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime get effectiveTo;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  @BuiltValueField(wireName: r'provenance_ref')
  String get provenanceRef;

  FinanceGovernancePublicationDto._();

  factory FinanceGovernancePublicationDto(
          [void updates(FinanceGovernancePublicationDtoBuilder b)]) =
      _$FinanceGovernancePublicationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceGovernancePublicationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceGovernancePublicationDto> get serializer =>
      _$FinanceGovernancePublicationDtoSerializer();
}

class _$FinanceGovernancePublicationDtoSerializer
    implements PrimitiveSerializer<FinanceGovernancePublicationDto> {
  @override
  final Iterable<Type> types = const [
    FinanceGovernancePublicationDto,
    _$FinanceGovernancePublicationDto
  ];

  @override
  final String wireName = r'FinanceGovernancePublicationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceGovernancePublicationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'draft_id';
    yield serializers.serialize(
      object.draftId,
      specifiedType: const FullType(String),
    );
    yield r'expected_previous_id';
    yield object.expectedPreviousId == null
        ? null
        : serializers.serialize(
            object.expectedPreviousId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'event_kind';
    yield serializers.serialize(
      object.eventKind,
      specifiedType:
          const FullType(FinanceGovernancePublicationDtoEventKindEnum),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effective_to';
    yield serializers.serialize(
      object.effectiveTo,
      specifiedType: const FullType(DateTime),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'evidence_ref';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'provenance_ref';
    yield serializers.serialize(
      object.provenanceRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceGovernancePublicationDto object, {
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
    required FinanceGovernancePublicationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'draft_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftId = valueDes;
          break;
        case r'expected_previous_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.expectedPreviousId = valueDes;
          break;
        case r'event_kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(FinanceGovernancePublicationDtoEventKindEnum),
          ) as FinanceGovernancePublicationDtoEventKindEnum;
          result.eventKind = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveTo = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'evidence_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceRef = valueDes;
          break;
        case r'provenance_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.provenanceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceGovernancePublicationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceGovernancePublicationDtoBuilder();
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

class FinanceGovernancePublicationDtoEventKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PUBLISH')
  static const FinanceGovernancePublicationDtoEventKindEnum PUBLISH =
      _$financeGovernancePublicationDtoEventKindEnum_PUBLISH;
  @BuiltValueEnumConst(wireName: r'RETIRE')
  static const FinanceGovernancePublicationDtoEventKindEnum RETIRE =
      _$financeGovernancePublicationDtoEventKindEnum_RETIRE;

  static Serializer<FinanceGovernancePublicationDtoEventKindEnum>
      get serializer =>
          _$financeGovernancePublicationDtoEventKindEnumSerializer;

  const FinanceGovernancePublicationDtoEventKindEnum._(String name)
      : super(name);

  static BuiltSet<FinanceGovernancePublicationDtoEventKindEnum> get values =>
      _$financeGovernancePublicationDtoEventKindEnumValues;
  static FinanceGovernancePublicationDtoEventKindEnum valueOf(String name) =>
      _$financeGovernancePublicationDtoEventKindEnumValueOf(name);
}
