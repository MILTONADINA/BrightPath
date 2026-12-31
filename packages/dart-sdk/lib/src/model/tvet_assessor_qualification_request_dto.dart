//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_assessor_qualification_request_dto.g.dart';

/// TvetAssessorQualificationRequestDto
///
/// Properties:
/// * [intentId]
/// * [organizationId]
/// * [reason]
/// * [evidenceRef]
/// * [effectiveFrom]
/// * [effectiveUntil]
/// * [action]
/// * [staffId]
/// * [ruleVersionId]
/// * [unitKey]
/// * [external_]
/// * [qualificationId]
@BuiltValue()
abstract class TvetAssessorQualificationRequestDto
    implements
        Built<TvetAssessorQualificationRequestDto,
            TvetAssessorQualificationRequestDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_until')
  DateTime? get effectiveUntil;

  @BuiltValueField(wireName: r'action')
  TvetAssessorQualificationRequestDtoActionEnum get action;
  // enum actionEnum {  grant,  withdraw,  };

  @BuiltValueField(wireName: r'staff_id')
  String? get staffId;

  @BuiltValueField(wireName: r'rule_version_id')
  String? get ruleVersionId;

  @BuiltValueField(wireName: r'unit_key')
  String? get unitKey;

  @BuiltValueField(wireName: r'external')
  bool? get external_;

  @BuiltValueField(wireName: r'qualification_id')
  String? get qualificationId;

  TvetAssessorQualificationRequestDto._();

  factory TvetAssessorQualificationRequestDto(
          [void updates(TvetAssessorQualificationRequestDtoBuilder b)]) =
      _$TvetAssessorQualificationRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetAssessorQualificationRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetAssessorQualificationRequestDto> get serializer =>
      _$TvetAssessorQualificationRequestDtoSerializer();
}

class _$TvetAssessorQualificationRequestDtoSerializer
    implements PrimitiveSerializer<TvetAssessorQualificationRequestDto> {
  @override
  final Iterable<Type> types = const [
    TvetAssessorQualificationRequestDto,
    _$TvetAssessorQualificationRequestDto
  ];

  @override
  final String wireName = r'TvetAssessorQualificationRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetAssessorQualificationRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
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
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    if (object.effectiveUntil != null) {
      yield r'effective_until';
      yield serializers.serialize(
        object.effectiveUntil,
        specifiedType: const FullType(DateTime),
      );
    }
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType:
          const FullType(TvetAssessorQualificationRequestDtoActionEnum),
    );
    if (object.staffId != null) {
      yield r'staff_id';
      yield serializers.serialize(
        object.staffId,
        specifiedType: const FullType(String),
      );
    }
    if (object.ruleVersionId != null) {
      yield r'rule_version_id';
      yield serializers.serialize(
        object.ruleVersionId,
        specifiedType: const FullType(String),
      );
    }
    if (object.unitKey != null) {
      yield r'unit_key';
      yield serializers.serialize(
        object.unitKey,
        specifiedType: const FullType(String),
      );
    }
    if (object.external_ != null) {
      yield r'external';
      yield serializers.serialize(
        object.external_,
        specifiedType: const FullType(bool),
      );
    }
    if (object.qualificationId != null) {
      yield r'qualification_id';
      yield serializers.serialize(
        object.qualificationId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetAssessorQualificationRequestDto object, {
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
    required TvetAssessorQualificationRequestDtoBuilder result,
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
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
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
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_until':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveUntil = valueDes;
          break;
        case r'action':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(TvetAssessorQualificationRequestDtoActionEnum),
          ) as TvetAssessorQualificationRequestDtoActionEnum;
          result.action = valueDes;
          break;
        case r'staff_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.staffId = valueDes;
          break;
        case r'rule_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.ruleVersionId = valueDes;
          break;
        case r'unit_key':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.unitKey = valueDes;
          break;
        case r'external':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.external_ = valueDes;
          break;
        case r'qualification_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.qualificationId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetAssessorQualificationRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetAssessorQualificationRequestDtoBuilder();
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

class TvetAssessorQualificationRequestDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'grant')
  static const TvetAssessorQualificationRequestDtoActionEnum grant =
      _$tvetAssessorQualificationRequestDtoActionEnum_grant;
  @BuiltValueEnumConst(wireName: r'withdraw')
  static const TvetAssessorQualificationRequestDtoActionEnum withdraw =
      _$tvetAssessorQualificationRequestDtoActionEnum_withdraw;

  static Serializer<TvetAssessorQualificationRequestDtoActionEnum>
      get serializer =>
          _$tvetAssessorQualificationRequestDtoActionEnumSerializer;

  const TvetAssessorQualificationRequestDtoActionEnum._(String name)
      : super(name);

  static BuiltSet<TvetAssessorQualificationRequestDtoActionEnum> get values =>
      _$tvetAssessorQualificationRequestDtoActionEnumValues;
  static TvetAssessorQualificationRequestDtoActionEnum valueOf(String name) =>
      _$tvetAssessorQualificationRequestDtoActionEnumValueOf(name);
}
