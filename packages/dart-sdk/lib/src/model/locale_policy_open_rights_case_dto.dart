//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_open_rights_case_dto.g.dart';

/// LocalePolicyOpenRightsCaseDto
///
/// Properties:
/// * [intentId]
/// * [organizationId] - The school addressed as controller
/// * [rightKind]
/// * [requesterKind]
/// * [subjectIdentifier] - The school identifier of the data subject
/// * [channel]
/// * [authorityEvidenceRef] - Opaque reference to authority evidence held by the school
@BuiltValue()
abstract class LocalePolicyOpenRightsCaseDto
    implements
        Built<
          LocalePolicyOpenRightsCaseDto,
          LocalePolicyOpenRightsCaseDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The school addressed as controller
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'right_kind')
  LocalePolicyOpenRightsCaseDtoRightKindEnum get rightKind;
  // enum rightKindEnum {  access,  correction,  restriction,  erasure,  };

  @BuiltValueField(wireName: r'requester_kind')
  LocalePolicyOpenRightsCaseDtoRequesterKindEnum get requesterKind;
  // enum requesterKindEnum {  subject,  guardian,  agent,  school_privacy_contact,  };

  /// The school identifier of the data subject
  @BuiltValueField(wireName: r'subject_identifier')
  String get subjectIdentifier;

  @BuiltValueField(wireName: r'channel')
  LocalePolicyOpenRightsCaseDtoChannelEnum get channel;
  // enum channelEnum {  portal,  school_assisted,  };

  /// Opaque reference to authority evidence held by the school
  @BuiltValueField(wireName: r'authority_evidence_ref')
  String? get authorityEvidenceRef;

  LocalePolicyOpenRightsCaseDto._();

  factory LocalePolicyOpenRightsCaseDto([
    void updates(LocalePolicyOpenRightsCaseDtoBuilder b),
  ]) = _$LocalePolicyOpenRightsCaseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyOpenRightsCaseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyOpenRightsCaseDto> get serializer =>
      _$LocalePolicyOpenRightsCaseDtoSerializer();
}

class _$LocalePolicyOpenRightsCaseDtoSerializer
    implements PrimitiveSerializer<LocalePolicyOpenRightsCaseDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyOpenRightsCaseDto,
    _$LocalePolicyOpenRightsCaseDto,
  ];

  @override
  final String wireName = r'LocalePolicyOpenRightsCaseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyOpenRightsCaseDto object, {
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
    yield r'right_kind';
    yield serializers.serialize(
      object.rightKind,
      specifiedType: const FullType(LocalePolicyOpenRightsCaseDtoRightKindEnum),
    );
    yield r'requester_kind';
    yield serializers.serialize(
      object.requesterKind,
      specifiedType: const FullType(
        LocalePolicyOpenRightsCaseDtoRequesterKindEnum,
      ),
    );
    yield r'subject_identifier';
    yield serializers.serialize(
      object.subjectIdentifier,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(LocalePolicyOpenRightsCaseDtoChannelEnum),
    );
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
    LocalePolicyOpenRightsCaseDto object, {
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
    required LocalePolicyOpenRightsCaseDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'right_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LocalePolicyOpenRightsCaseDtoRightKindEnum,
                    ),
                  )
                  as LocalePolicyOpenRightsCaseDtoRightKindEnum;
          result.rightKind = valueDes;
          break;
        case r'requester_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LocalePolicyOpenRightsCaseDtoRequesterKindEnum,
                    ),
                  )
                  as LocalePolicyOpenRightsCaseDtoRequesterKindEnum;
          result.requesterKind = valueDes;
          break;
        case r'subject_identifier':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectIdentifier = valueDes;
          break;
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LocalePolicyOpenRightsCaseDtoChannelEnum,
                    ),
                  )
                  as LocalePolicyOpenRightsCaseDtoChannelEnum;
          result.channel = valueDes;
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
  LocalePolicyOpenRightsCaseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyOpenRightsCaseDtoBuilder();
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

class LocalePolicyOpenRightsCaseDtoRightKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'access')
  static const LocalePolicyOpenRightsCaseDtoRightKindEnum access =
      _$localePolicyOpenRightsCaseDtoRightKindEnum_access;
  @BuiltValueEnumConst(wireName: r'correction')
  static const LocalePolicyOpenRightsCaseDtoRightKindEnum correction =
      _$localePolicyOpenRightsCaseDtoRightKindEnum_correction;
  @BuiltValueEnumConst(wireName: r'restriction')
  static const LocalePolicyOpenRightsCaseDtoRightKindEnum restriction =
      _$localePolicyOpenRightsCaseDtoRightKindEnum_restriction;
  @BuiltValueEnumConst(wireName: r'erasure')
  static const LocalePolicyOpenRightsCaseDtoRightKindEnum erasure =
      _$localePolicyOpenRightsCaseDtoRightKindEnum_erasure;

  static Serializer<LocalePolicyOpenRightsCaseDtoRightKindEnum>
  get serializer => _$localePolicyOpenRightsCaseDtoRightKindEnumSerializer;

  const LocalePolicyOpenRightsCaseDtoRightKindEnum._(String name) : super(name);

  static BuiltSet<LocalePolicyOpenRightsCaseDtoRightKindEnum> get values =>
      _$localePolicyOpenRightsCaseDtoRightKindEnumValues;
  static LocalePolicyOpenRightsCaseDtoRightKindEnum valueOf(String name) =>
      _$localePolicyOpenRightsCaseDtoRightKindEnumValueOf(name);
}

class LocalePolicyOpenRightsCaseDtoRequesterKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'subject')
  static const LocalePolicyOpenRightsCaseDtoRequesterKindEnum subject =
      _$localePolicyOpenRightsCaseDtoRequesterKindEnum_subject;
  @BuiltValueEnumConst(wireName: r'guardian')
  static const LocalePolicyOpenRightsCaseDtoRequesterKindEnum guardian =
      _$localePolicyOpenRightsCaseDtoRequesterKindEnum_guardian;
  @BuiltValueEnumConst(wireName: r'agent')
  static const LocalePolicyOpenRightsCaseDtoRequesterKindEnum agent =
      _$localePolicyOpenRightsCaseDtoRequesterKindEnum_agent;
  @BuiltValueEnumConst(wireName: r'school_privacy_contact')
  static const LocalePolicyOpenRightsCaseDtoRequesterKindEnum
  schoolPrivacyContact =
      _$localePolicyOpenRightsCaseDtoRequesterKindEnum_schoolPrivacyContact;

  static Serializer<LocalePolicyOpenRightsCaseDtoRequesterKindEnum>
  get serializer => _$localePolicyOpenRightsCaseDtoRequesterKindEnumSerializer;

  const LocalePolicyOpenRightsCaseDtoRequesterKindEnum._(String name)
    : super(name);

  static BuiltSet<LocalePolicyOpenRightsCaseDtoRequesterKindEnum> get values =>
      _$localePolicyOpenRightsCaseDtoRequesterKindEnumValues;
  static LocalePolicyOpenRightsCaseDtoRequesterKindEnum valueOf(String name) =>
      _$localePolicyOpenRightsCaseDtoRequesterKindEnumValueOf(name);
}

class LocalePolicyOpenRightsCaseDtoChannelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'portal')
  static const LocalePolicyOpenRightsCaseDtoChannelEnum portal =
      _$localePolicyOpenRightsCaseDtoChannelEnum_portal;
  @BuiltValueEnumConst(wireName: r'school_assisted')
  static const LocalePolicyOpenRightsCaseDtoChannelEnum schoolAssisted =
      _$localePolicyOpenRightsCaseDtoChannelEnum_schoolAssisted;

  static Serializer<LocalePolicyOpenRightsCaseDtoChannelEnum> get serializer =>
      _$localePolicyOpenRightsCaseDtoChannelEnumSerializer;

  const LocalePolicyOpenRightsCaseDtoChannelEnum._(String name) : super(name);

  static BuiltSet<LocalePolicyOpenRightsCaseDtoChannelEnum> get values =>
      _$localePolicyOpenRightsCaseDtoChannelEnumValues;
  static LocalePolicyOpenRightsCaseDtoChannelEnum valueOf(String name) =>
      _$localePolicyOpenRightsCaseDtoChannelEnumValueOf(name);
}
