//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/qualification_evidence_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'qualification_fact_write_dto.g.dart';

/// QualificationFactWriteDto
///
/// Properties:
/// * [organizationId]
/// * [programmeId]
/// * [version]
/// * [supersedesId]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [reason]
/// * [evidence]
/// * [intentId]
/// * [subjectId]
/// * [criterion]
/// * [purpose]
/// * [relatedPersonId]
/// * [policyId]
/// * [declarationId]
/// * [state]
/// * [details]
@BuiltValue()
abstract class QualificationFactWriteDto
    implements
        Built<QualificationFactWriteDto, QualificationFactWriteDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'programme_id')
  String get programmeId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime get effectiveTo;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidence')
  BuiltList<QualificationEvidenceDto> get evidence;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'subject_id')
  String get subjectId;

  @BuiltValueField(wireName: r'criterion')
  String get criterion;

  @BuiltValueField(wireName: r'purpose')
  QualificationFactWriteDtoPurposeEnum get purpose;
  // enum purposeEnum {  supervision,  examination,  academic,  };

  @BuiltValueField(wireName: r'related_person_id')
  String? get relatedPersonId;

  @BuiltValueField(wireName: r'policy_id')
  String get policyId;

  @BuiltValueField(wireName: r'declaration_id')
  String? get declarationId;

  @BuiltValueField(wireName: r'state')
  QualificationFactWriteDtoStateEnum get state;
  // enum stateEnum {  accepted,  rejected,  revoked,  declared,  clear,  conflict,  };

  @BuiltValueField(wireName: r'details')
  BuiltMap<String, JsonObject?> get details;

  QualificationFactWriteDto._();

  factory QualificationFactWriteDto(
          [void updates(QualificationFactWriteDtoBuilder b)]) =
      _$QualificationFactWriteDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(QualificationFactWriteDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<QualificationFactWriteDto> get serializer =>
      _$QualificationFactWriteDtoSerializer();
}

class _$QualificationFactWriteDtoSerializer
    implements PrimitiveSerializer<QualificationFactWriteDto> {
  @override
  final Iterable<Type> types = const [
    QualificationFactWriteDto,
    _$QualificationFactWriteDto
  ];

  @override
  final String wireName = r'QualificationFactWriteDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    QualificationFactWriteDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'programme_id';
    yield serializers.serialize(
      object.programmeId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    if (object.supersedesId != null) {
      yield r'supersedes_id';
      yield serializers.serialize(
        object.supersedesId,
        specifiedType: const FullType.nullable(String),
      );
    }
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
    yield r'evidence';
    yield serializers.serialize(
      object.evidence,
      specifiedType:
          const FullType(BuiltList, [FullType(QualificationEvidenceDto)]),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'subject_id';
    yield serializers.serialize(
      object.subjectId,
      specifiedType: const FullType(String),
    );
    yield r'criterion';
    yield serializers.serialize(
      object.criterion,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(QualificationFactWriteDtoPurposeEnum),
    );
    if (object.relatedPersonId != null) {
      yield r'related_person_id';
      yield serializers.serialize(
        object.relatedPersonId,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'policy_id';
    yield serializers.serialize(
      object.policyId,
      specifiedType: const FullType(String),
    );
    if (object.declarationId != null) {
      yield r'declaration_id';
      yield serializers.serialize(
        object.declarationId,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(QualificationFactWriteDtoStateEnum),
    );
    yield r'details';
    yield serializers.serialize(
      object.details,
      specifiedType: const FullType(
          BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    QualificationFactWriteDto object, {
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
    required QualificationFactWriteDtoBuilder result,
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
        case r'programme_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.programmeId = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'supersedes_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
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
        case r'evidence':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(QualificationEvidenceDto)]),
          ) as BuiltList<QualificationEvidenceDto>;
          result.evidence.replace(valueDes);
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'subject_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.subjectId = valueDes;
          break;
        case r'criterion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.criterion = valueDes;
          break;
        case r'purpose':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(QualificationFactWriteDtoPurposeEnum),
          ) as QualificationFactWriteDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'related_person_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.relatedPersonId = valueDes;
          break;
        case r'policy_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.policyId = valueDes;
          break;
        case r'declaration_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.declarationId = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(QualificationFactWriteDtoStateEnum),
          ) as QualificationFactWriteDtoStateEnum;
          result.state = valueDes;
          break;
        case r'details':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
          ) as BuiltMap<String, JsonObject?>;
          result.details.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  QualificationFactWriteDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = QualificationFactWriteDtoBuilder();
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

class QualificationFactWriteDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'supervision')
  static const QualificationFactWriteDtoPurposeEnum supervision =
      _$qualificationFactWriteDtoPurposeEnum_supervision;
  @BuiltValueEnumConst(wireName: r'examination')
  static const QualificationFactWriteDtoPurposeEnum examination =
      _$qualificationFactWriteDtoPurposeEnum_examination;
  @BuiltValueEnumConst(wireName: r'academic')
  static const QualificationFactWriteDtoPurposeEnum academic =
      _$qualificationFactWriteDtoPurposeEnum_academic;

  static Serializer<QualificationFactWriteDtoPurposeEnum> get serializer =>
      _$qualificationFactWriteDtoPurposeEnumSerializer;

  const QualificationFactWriteDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<QualificationFactWriteDtoPurposeEnum> get values =>
      _$qualificationFactWriteDtoPurposeEnumValues;
  static QualificationFactWriteDtoPurposeEnum valueOf(String name) =>
      _$qualificationFactWriteDtoPurposeEnumValueOf(name);
}

class QualificationFactWriteDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'accepted')
  static const QualificationFactWriteDtoStateEnum accepted =
      _$qualificationFactWriteDtoStateEnum_accepted;
  @BuiltValueEnumConst(wireName: r'rejected')
  static const QualificationFactWriteDtoStateEnum rejected =
      _$qualificationFactWriteDtoStateEnum_rejected;
  @BuiltValueEnumConst(wireName: r'revoked')
  static const QualificationFactWriteDtoStateEnum revoked =
      _$qualificationFactWriteDtoStateEnum_revoked;
  @BuiltValueEnumConst(wireName: r'declared')
  static const QualificationFactWriteDtoStateEnum declared =
      _$qualificationFactWriteDtoStateEnum_declared;
  @BuiltValueEnumConst(wireName: r'clear')
  static const QualificationFactWriteDtoStateEnum clear =
      _$qualificationFactWriteDtoStateEnum_clear;
  @BuiltValueEnumConst(wireName: r'conflict')
  static const QualificationFactWriteDtoStateEnum conflict =
      _$qualificationFactWriteDtoStateEnum_conflict;

  static Serializer<QualificationFactWriteDtoStateEnum> get serializer =>
      _$qualificationFactWriteDtoStateEnumSerializer;

  const QualificationFactWriteDtoStateEnum._(String name) : super(name);

  static BuiltSet<QualificationFactWriteDtoStateEnum> get values =>
      _$qualificationFactWriteDtoStateEnumValues;
  static QualificationFactWriteDtoStateEnum valueOf(String name) =>
      _$qualificationFactWriteDtoStateEnumValueOf(name);
}
