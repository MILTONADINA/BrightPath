//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_open_rights_case_dto.g.dart';

/// PrivacyOpenRightsCaseDto
///
/// Properties:
/// * [intentId] - Client intent id; replay returns the same case
/// * [caseType]
/// * [intakeChannel]
/// * [claimedSubject] - The identifier the requester gave for the subject (email, admission number). Stored only as a digest.
/// * [organizationId] - School leaf to file under; must be within the handler scope
@BuiltValue()
abstract class PrivacyOpenRightsCaseDto
    implements
        Built<PrivacyOpenRightsCaseDto, PrivacyOpenRightsCaseDtoBuilder> {
  /// Client intent id; replay returns the same case
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'case_type')
  PrivacyOpenRightsCaseDtoCaseTypeEnum get caseType;
  // enum caseTypeEnum {  ACCESS,  PORTABILITY,  CORRECTION,  RESTRICTION,  OBJECTION,  ERASURE,  };

  @BuiltValueField(wireName: r'intake_channel')
  PrivacyOpenRightsCaseDtoIntakeChannelEnum get intakeChannel;
  // enum intakeChannelEnum {  SCHOOL_OFFICE,  WRITTEN_LETTER,  EMAIL,  PHONE,  ASSISTED_IN_PERSON,  };

  /// The identifier the requester gave for the subject (email, admission number). Stored only as a digest.
  @BuiltValueField(wireName: r'claimed_subject')
  String get claimedSubject;

  /// School leaf to file under; must be within the handler scope
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  PrivacyOpenRightsCaseDto._();

  factory PrivacyOpenRightsCaseDto([
    void updates(PrivacyOpenRightsCaseDtoBuilder b),
  ]) = _$PrivacyOpenRightsCaseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyOpenRightsCaseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyOpenRightsCaseDto> get serializer =>
      _$PrivacyOpenRightsCaseDtoSerializer();
}

class _$PrivacyOpenRightsCaseDtoSerializer
    implements PrimitiveSerializer<PrivacyOpenRightsCaseDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyOpenRightsCaseDto,
    _$PrivacyOpenRightsCaseDto,
  ];

  @override
  final String wireName = r'PrivacyOpenRightsCaseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyOpenRightsCaseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'case_type';
    yield serializers.serialize(
      object.caseType,
      specifiedType: const FullType(PrivacyOpenRightsCaseDtoCaseTypeEnum),
    );
    yield r'intake_channel';
    yield serializers.serialize(
      object.intakeChannel,
      specifiedType: const FullType(PrivacyOpenRightsCaseDtoIntakeChannelEnum),
    );
    yield r'claimed_subject';
    yield serializers.serialize(
      object.claimedSubject,
      specifiedType: const FullType(String),
    );
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyOpenRightsCaseDto object, {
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
    required PrivacyOpenRightsCaseDtoBuilder result,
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
        case r'case_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(PrivacyOpenRightsCaseDtoCaseTypeEnum),
          ) as PrivacyOpenRightsCaseDtoCaseTypeEnum;
          result.caseType = valueDes;
          break;
        case r'intake_channel':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              PrivacyOpenRightsCaseDtoIntakeChannelEnum,
            ),
          ) as PrivacyOpenRightsCaseDtoIntakeChannelEnum;
          result.intakeChannel = valueDes;
          break;
        case r'claimed_subject':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.claimedSubject = valueDes;
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyOpenRightsCaseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyOpenRightsCaseDtoBuilder();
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

class PrivacyOpenRightsCaseDtoCaseTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACCESS')
  static const PrivacyOpenRightsCaseDtoCaseTypeEnum ACCESS =
      _$privacyOpenRightsCaseDtoCaseTypeEnum_ACCESS;
  @BuiltValueEnumConst(wireName: r'PORTABILITY')
  static const PrivacyOpenRightsCaseDtoCaseTypeEnum PORTABILITY =
      _$privacyOpenRightsCaseDtoCaseTypeEnum_PORTABILITY;
  @BuiltValueEnumConst(wireName: r'CORRECTION')
  static const PrivacyOpenRightsCaseDtoCaseTypeEnum CORRECTION =
      _$privacyOpenRightsCaseDtoCaseTypeEnum_CORRECTION;
  @BuiltValueEnumConst(wireName: r'RESTRICTION')
  static const PrivacyOpenRightsCaseDtoCaseTypeEnum RESTRICTION =
      _$privacyOpenRightsCaseDtoCaseTypeEnum_RESTRICTION;
  @BuiltValueEnumConst(wireName: r'OBJECTION')
  static const PrivacyOpenRightsCaseDtoCaseTypeEnum OBJECTION =
      _$privacyOpenRightsCaseDtoCaseTypeEnum_OBJECTION;
  @BuiltValueEnumConst(wireName: r'ERASURE')
  static const PrivacyOpenRightsCaseDtoCaseTypeEnum ERASURE =
      _$privacyOpenRightsCaseDtoCaseTypeEnum_ERASURE;

  static Serializer<PrivacyOpenRightsCaseDtoCaseTypeEnum> get serializer =>
      _$privacyOpenRightsCaseDtoCaseTypeEnumSerializer;

  const PrivacyOpenRightsCaseDtoCaseTypeEnum._(String name) : super(name);

  static BuiltSet<PrivacyOpenRightsCaseDtoCaseTypeEnum> get values =>
      _$privacyOpenRightsCaseDtoCaseTypeEnumValues;
  static PrivacyOpenRightsCaseDtoCaseTypeEnum valueOf(String name) =>
      _$privacyOpenRightsCaseDtoCaseTypeEnumValueOf(name);
}

class PrivacyOpenRightsCaseDtoIntakeChannelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SCHOOL_OFFICE')
  static const PrivacyOpenRightsCaseDtoIntakeChannelEnum SCHOOL_OFFICE =
      _$privacyOpenRightsCaseDtoIntakeChannelEnum_SCHOOL_OFFICE;
  @BuiltValueEnumConst(wireName: r'WRITTEN_LETTER')
  static const PrivacyOpenRightsCaseDtoIntakeChannelEnum WRITTEN_LETTER =
      _$privacyOpenRightsCaseDtoIntakeChannelEnum_WRITTEN_LETTER;
  @BuiltValueEnumConst(wireName: r'EMAIL')
  static const PrivacyOpenRightsCaseDtoIntakeChannelEnum EMAIL =
      _$privacyOpenRightsCaseDtoIntakeChannelEnum_EMAIL;
  @BuiltValueEnumConst(wireName: r'PHONE')
  static const PrivacyOpenRightsCaseDtoIntakeChannelEnum PHONE =
      _$privacyOpenRightsCaseDtoIntakeChannelEnum_PHONE;
  @BuiltValueEnumConst(wireName: r'ASSISTED_IN_PERSON')
  static const PrivacyOpenRightsCaseDtoIntakeChannelEnum ASSISTED_IN_PERSON =
      _$privacyOpenRightsCaseDtoIntakeChannelEnum_ASSISTED_IN_PERSON;

  static Serializer<PrivacyOpenRightsCaseDtoIntakeChannelEnum> get serializer =>
      _$privacyOpenRightsCaseDtoIntakeChannelEnumSerializer;

  const PrivacyOpenRightsCaseDtoIntakeChannelEnum._(String name) : super(name);

  static BuiltSet<PrivacyOpenRightsCaseDtoIntakeChannelEnum> get values =>
      _$privacyOpenRightsCaseDtoIntakeChannelEnumValues;
  static PrivacyOpenRightsCaseDtoIntakeChannelEnum valueOf(String name) =>
      _$privacyOpenRightsCaseDtoIntakeChannelEnumValueOf(name);
}
