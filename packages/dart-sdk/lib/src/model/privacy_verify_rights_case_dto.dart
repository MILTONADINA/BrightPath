//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_verify_rights_case_dto.g.dart';

/// PrivacyVerifyRightsCaseDto
///
/// Properties:
/// * [expectedVersion] - Case version read by the handler (compare-and-set)
/// * [requesterAuthority]
/// * [subjectRef] - Resolved subject (user or learner) in this tenant
/// * [requesterRef] - Requester principal, when one exists
/// * [authorityEvidenceRef] - Reference to identity and authority evidence held offline
@BuiltValue()
abstract class PrivacyVerifyRightsCaseDto
    implements
        Built<PrivacyVerifyRightsCaseDto, PrivacyVerifyRightsCaseDtoBuilder> {
  /// Case version read by the handler (compare-and-set)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'requester_authority')
  PrivacyVerifyRightsCaseDtoRequesterAuthorityEnum get requesterAuthority;
  // enum requesterAuthorityEnum {  SUBJECT,  REPRESENTATIVE,  CONTROLLER_INSTRUCTION,  UNRELATED,  UNVERIFIED,  };

  /// Resolved subject (user or learner) in this tenant
  @BuiltValueField(wireName: r'subject_ref')
  String get subjectRef;

  /// Requester principal, when one exists
  @BuiltValueField(wireName: r'requester_ref')
  String? get requesterRef;

  /// Reference to identity and authority evidence held offline
  @BuiltValueField(wireName: r'authority_evidence_ref')
  String? get authorityEvidenceRef;

  PrivacyVerifyRightsCaseDto._();

  factory PrivacyVerifyRightsCaseDto([
    void updates(PrivacyVerifyRightsCaseDtoBuilder b),
  ]) = _$PrivacyVerifyRightsCaseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyVerifyRightsCaseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyVerifyRightsCaseDto> get serializer =>
      _$PrivacyVerifyRightsCaseDtoSerializer();
}

class _$PrivacyVerifyRightsCaseDtoSerializer
    implements PrimitiveSerializer<PrivacyVerifyRightsCaseDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyVerifyRightsCaseDto,
    _$PrivacyVerifyRightsCaseDto,
  ];

  @override
  final String wireName = r'PrivacyVerifyRightsCaseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyVerifyRightsCaseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'requester_authority';
    yield serializers.serialize(
      object.requesterAuthority,
      specifiedType: const FullType(
        PrivacyVerifyRightsCaseDtoRequesterAuthorityEnum,
      ),
    );
    yield r'subject_ref';
    yield serializers.serialize(
      object.subjectRef,
      specifiedType: const FullType(String),
    );
    if (object.requesterRef != null) {
      yield r'requester_ref';
      yield serializers.serialize(
        object.requesterRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.authorityEvidenceRef != null) {
      yield r'authority_evidence_ref';
      yield serializers.serialize(
        object.authorityEvidenceRef,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyVerifyRightsCaseDto object, {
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
    required PrivacyVerifyRightsCaseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'requester_authority':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyVerifyRightsCaseDtoRequesterAuthorityEnum,
                    ),
                  )
                  as PrivacyVerifyRightsCaseDtoRequesterAuthorityEnum;
          result.requesterAuthority = valueDes;
          break;
        case r'subject_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectRef = valueDes;
          break;
        case r'requester_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requesterRef = valueDes;
          break;
        case r'authority_evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.authorityEvidenceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyVerifyRightsCaseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyVerifyRightsCaseDtoBuilder();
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

class PrivacyVerifyRightsCaseDtoRequesterAuthorityEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SUBJECT')
  static const PrivacyVerifyRightsCaseDtoRequesterAuthorityEnum SUBJECT =
      _$privacyVerifyRightsCaseDtoRequesterAuthorityEnum_SUBJECT;
  @BuiltValueEnumConst(wireName: r'REPRESENTATIVE')
  static const PrivacyVerifyRightsCaseDtoRequesterAuthorityEnum REPRESENTATIVE =
      _$privacyVerifyRightsCaseDtoRequesterAuthorityEnum_REPRESENTATIVE;
  @BuiltValueEnumConst(wireName: r'CONTROLLER_INSTRUCTION')
  static const PrivacyVerifyRightsCaseDtoRequesterAuthorityEnum
  CONTROLLER_INSTRUCTION =
      _$privacyVerifyRightsCaseDtoRequesterAuthorityEnum_CONTROLLER_INSTRUCTION;
  @BuiltValueEnumConst(wireName: r'UNRELATED')
  static const PrivacyVerifyRightsCaseDtoRequesterAuthorityEnum UNRELATED =
      _$privacyVerifyRightsCaseDtoRequesterAuthorityEnum_UNRELATED;
  @BuiltValueEnumConst(wireName: r'UNVERIFIED')
  static const PrivacyVerifyRightsCaseDtoRequesterAuthorityEnum UNVERIFIED =
      _$privacyVerifyRightsCaseDtoRequesterAuthorityEnum_UNVERIFIED;

  static Serializer<PrivacyVerifyRightsCaseDtoRequesterAuthorityEnum>
  get serializer =>
      _$privacyVerifyRightsCaseDtoRequesterAuthorityEnumSerializer;

  const PrivacyVerifyRightsCaseDtoRequesterAuthorityEnum._(String name)
    : super(name);

  static BuiltSet<PrivacyVerifyRightsCaseDtoRequesterAuthorityEnum>
  get values => _$privacyVerifyRightsCaseDtoRequesterAuthorityEnumValues;
  static PrivacyVerifyRightsCaseDtoRequesterAuthorityEnum valueOf(
    String name,
  ) => _$privacyVerifyRightsCaseDtoRequesterAuthorityEnumValueOf(name);
}
