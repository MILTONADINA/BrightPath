//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'consent_scope_grant_dto.g.dart';

/// ConsentScopeGrantDto
///
/// Properties:
/// * [intentId] - Client intent id (replay-safe)
/// * [subjectKind]
/// * [subjectRef] - USER: the caller. STUDENT: the represented student.
/// * [authority] - Claimed authority; verified server-side, never trusted
/// * [purpose] - Registered purpose id
/// * [fields] - Exact field set; must lie inside the registered purpose
/// * [audience] - Registered audience id
/// * [noticeVersion] - The notice version shown to the grantor
/// * [organizationId] - School for a USER subject when the caller holds several; ignored scope is refused
@BuiltValue()
abstract class ConsentScopeGrantDto
    implements Built<ConsentScopeGrantDto, ConsentScopeGrantDtoBuilder> {
  /// Client intent id (replay-safe)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'subject_kind')
  ConsentScopeGrantDtoSubjectKindEnum get subjectKind;
  // enum subjectKindEnum {  USER,  STUDENT,  };

  /// USER: the caller. STUDENT: the represented student.
  @BuiltValueField(wireName: r'subject_ref')
  String get subjectRef;

  /// Claimed authority; verified server-side, never trusted
  @BuiltValueField(wireName: r'authority')
  ConsentScopeGrantDtoAuthorityEnum get authority;
  // enum authorityEnum {  SUBJECT,  REPRESENTATIVE,  };

  /// Registered purpose id
  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  /// Exact field set; must lie inside the registered purpose
  @BuiltValueField(wireName: r'fields')
  BuiltList<String> get fields;

  /// Registered audience id
  @BuiltValueField(wireName: r'audience')
  String get audience;

  /// The notice version shown to the grantor
  @BuiltValueField(wireName: r'notice_version')
  String get noticeVersion;

  /// School for a USER subject when the caller holds several; ignored scope is refused
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  ConsentScopeGrantDto._();

  factory ConsentScopeGrantDto([void updates(ConsentScopeGrantDtoBuilder b)]) =
      _$ConsentScopeGrantDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConsentScopeGrantDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConsentScopeGrantDto> get serializer =>
      _$ConsentScopeGrantDtoSerializer();
}

class _$ConsentScopeGrantDtoSerializer
    implements PrimitiveSerializer<ConsentScopeGrantDto> {
  @override
  final Iterable<Type> types = const [
    ConsentScopeGrantDto,
    _$ConsentScopeGrantDto,
  ];

  @override
  final String wireName = r'ConsentScopeGrantDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConsentScopeGrantDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'subject_kind';
    yield serializers.serialize(
      object.subjectKind,
      specifiedType: const FullType(ConsentScopeGrantDtoSubjectKindEnum),
    );
    yield r'subject_ref';
    yield serializers.serialize(
      object.subjectRef,
      specifiedType: const FullType(String),
    );
    yield r'authority';
    yield serializers.serialize(
      object.authority,
      specifiedType: const FullType(ConsentScopeGrantDtoAuthorityEnum),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'fields';
    yield serializers.serialize(
      object.fields,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(String),
    );
    yield r'notice_version';
    yield serializers.serialize(
      object.noticeVersion,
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
    ConsentScopeGrantDto object, {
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
    required ConsentScopeGrantDtoBuilder result,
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
        case r'subject_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ConsentScopeGrantDtoSubjectKindEnum,
                    ),
                  )
                  as ConsentScopeGrantDtoSubjectKindEnum;
          result.subjectKind = valueDes;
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
        case r'authority':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ConsentScopeGrantDtoAuthorityEnum,
                    ),
                  )
                  as ConsentScopeGrantDtoAuthorityEnum;
          result.authority = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.fields.replace(valueDes);
          break;
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.audience = valueDes;
          break;
        case r'notice_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.noticeVersion = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConsentScopeGrantDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConsentScopeGrantDtoBuilder();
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

class ConsentScopeGrantDtoSubjectKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'USER')
  static const ConsentScopeGrantDtoSubjectKindEnum USER =
      _$consentScopeGrantDtoSubjectKindEnum_USER;
  @BuiltValueEnumConst(wireName: r'STUDENT')
  static const ConsentScopeGrantDtoSubjectKindEnum STUDENT =
      _$consentScopeGrantDtoSubjectKindEnum_STUDENT;

  static Serializer<ConsentScopeGrantDtoSubjectKindEnum> get serializer =>
      _$consentScopeGrantDtoSubjectKindEnumSerializer;

  const ConsentScopeGrantDtoSubjectKindEnum._(String name) : super(name);

  static BuiltSet<ConsentScopeGrantDtoSubjectKindEnum> get values =>
      _$consentScopeGrantDtoSubjectKindEnumValues;
  static ConsentScopeGrantDtoSubjectKindEnum valueOf(String name) =>
      _$consentScopeGrantDtoSubjectKindEnumValueOf(name);
}

class ConsentScopeGrantDtoAuthorityEnum extends EnumClass {
  /// Claimed authority; verified server-side, never trusted
  @BuiltValueEnumConst(wireName: r'SUBJECT')
  static const ConsentScopeGrantDtoAuthorityEnum SUBJECT =
      _$consentScopeGrantDtoAuthorityEnum_SUBJECT;

  /// Claimed authority; verified server-side, never trusted
  @BuiltValueEnumConst(wireName: r'REPRESENTATIVE')
  static const ConsentScopeGrantDtoAuthorityEnum REPRESENTATIVE =
      _$consentScopeGrantDtoAuthorityEnum_REPRESENTATIVE;

  static Serializer<ConsentScopeGrantDtoAuthorityEnum> get serializer =>
      _$consentScopeGrantDtoAuthorityEnumSerializer;

  const ConsentScopeGrantDtoAuthorityEnum._(String name) : super(name);

  static BuiltSet<ConsentScopeGrantDtoAuthorityEnum> get values =>
      _$consentScopeGrantDtoAuthorityEnumValues;
  static ConsentScopeGrantDtoAuthorityEnum valueOf(String name) =>
      _$consentScopeGrantDtoAuthorityEnumValueOf(name);
}
