//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'consent_scope_grant_view_dto.g.dart';

/// ConsentScopeGrantViewDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [subjectKind]
/// * [subjectRef]
/// * [authority]
/// * [ageBasis]
/// * [purpose]
/// * [fields]
/// * [audience]
/// * [noticeVersion]
/// * [grantedAt]
/// * [withdrawnAt]
/// * [supersededBy]
/// * [version]
@BuiltValue()
abstract class ConsentScopeGrantViewDto
    implements
        Built<ConsentScopeGrantViewDto, ConsentScopeGrantViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'subject_kind')
  ConsentScopeGrantViewDtoSubjectKindEnum get subjectKind;
  // enum subjectKindEnum {  USER,  STUDENT,  };

  @BuiltValueField(wireName: r'subject_ref')
  String get subjectRef;

  @BuiltValueField(wireName: r'authority')
  ConsentScopeGrantViewDtoAuthorityEnum get authority;
  // enum authorityEnum {  SUBJECT,  REPRESENTATIVE,  };

  @BuiltValueField(wireName: r'age_basis')
  ConsentScopeGrantViewDtoAgeBasisEnum get ageBasis;
  // enum ageBasisEnum {  ADULT,  MINOR,  UNKNOWN,  };

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'fields')
  BuiltList<String> get fields;

  @BuiltValueField(wireName: r'audience')
  String get audience;

  @BuiltValueField(wireName: r'notice_version')
  String get noticeVersion;

  @BuiltValueField(wireName: r'granted_at')
  DateTime get grantedAt;

  @BuiltValueField(wireName: r'withdrawn_at')
  DateTime? get withdrawnAt;

  @BuiltValueField(wireName: r'superseded_by')
  String? get supersededBy;

  @BuiltValueField(wireName: r'version')
  num get version;

  ConsentScopeGrantViewDto._();

  factory ConsentScopeGrantViewDto([
    void updates(ConsentScopeGrantViewDtoBuilder b),
  ]) = _$ConsentScopeGrantViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConsentScopeGrantViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConsentScopeGrantViewDto> get serializer =>
      _$ConsentScopeGrantViewDtoSerializer();
}

class _$ConsentScopeGrantViewDtoSerializer
    implements PrimitiveSerializer<ConsentScopeGrantViewDto> {
  @override
  final Iterable<Type> types = const [
    ConsentScopeGrantViewDto,
    _$ConsentScopeGrantViewDto,
  ];

  @override
  final String wireName = r'ConsentScopeGrantViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConsentScopeGrantViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'subject_kind';
    yield serializers.serialize(
      object.subjectKind,
      specifiedType: const FullType(ConsentScopeGrantViewDtoSubjectKindEnum),
    );
    yield r'subject_ref';
    yield serializers.serialize(
      object.subjectRef,
      specifiedType: const FullType(String),
    );
    yield r'authority';
    yield serializers.serialize(
      object.authority,
      specifiedType: const FullType(ConsentScopeGrantViewDtoAuthorityEnum),
    );
    yield r'age_basis';
    yield serializers.serialize(
      object.ageBasis,
      specifiedType: const FullType(ConsentScopeGrantViewDtoAgeBasisEnum),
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
    yield r'granted_at';
    yield serializers.serialize(
      object.grantedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'withdrawn_at';
    yield object.withdrawnAt == null
        ? null
        : serializers.serialize(
            object.withdrawnAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'superseded_by';
    yield object.supersededBy == null
        ? null
        : serializers.serialize(
            object.supersededBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConsentScopeGrantViewDto object, {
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
    required ConsentScopeGrantViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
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
        case r'subject_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ConsentScopeGrantViewDtoSubjectKindEnum,
                    ),
                  )
                  as ConsentScopeGrantViewDtoSubjectKindEnum;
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
                      ConsentScopeGrantViewDtoAuthorityEnum,
                    ),
                  )
                  as ConsentScopeGrantViewDtoAuthorityEnum;
          result.authority = valueDes;
          break;
        case r'age_basis':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ConsentScopeGrantViewDtoAgeBasisEnum,
                    ),
                  )
                  as ConsentScopeGrantViewDtoAgeBasisEnum;
          result.ageBasis = valueDes;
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
        case r'granted_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.grantedAt = valueDes;
          break;
        case r'withdrawn_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.withdrawnAt = valueDes;
          break;
        case r'superseded_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersededBy = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConsentScopeGrantViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConsentScopeGrantViewDtoBuilder();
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

class ConsentScopeGrantViewDtoSubjectKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'USER')
  static const ConsentScopeGrantViewDtoSubjectKindEnum USER =
      _$consentScopeGrantViewDtoSubjectKindEnum_USER;
  @BuiltValueEnumConst(wireName: r'STUDENT')
  static const ConsentScopeGrantViewDtoSubjectKindEnum STUDENT =
      _$consentScopeGrantViewDtoSubjectKindEnum_STUDENT;

  static Serializer<ConsentScopeGrantViewDtoSubjectKindEnum> get serializer =>
      _$consentScopeGrantViewDtoSubjectKindEnumSerializer;

  const ConsentScopeGrantViewDtoSubjectKindEnum._(String name) : super(name);

  static BuiltSet<ConsentScopeGrantViewDtoSubjectKindEnum> get values =>
      _$consentScopeGrantViewDtoSubjectKindEnumValues;
  static ConsentScopeGrantViewDtoSubjectKindEnum valueOf(String name) =>
      _$consentScopeGrantViewDtoSubjectKindEnumValueOf(name);
}

class ConsentScopeGrantViewDtoAuthorityEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SUBJECT')
  static const ConsentScopeGrantViewDtoAuthorityEnum SUBJECT =
      _$consentScopeGrantViewDtoAuthorityEnum_SUBJECT;
  @BuiltValueEnumConst(wireName: r'REPRESENTATIVE')
  static const ConsentScopeGrantViewDtoAuthorityEnum REPRESENTATIVE =
      _$consentScopeGrantViewDtoAuthorityEnum_REPRESENTATIVE;

  static Serializer<ConsentScopeGrantViewDtoAuthorityEnum> get serializer =>
      _$consentScopeGrantViewDtoAuthorityEnumSerializer;

  const ConsentScopeGrantViewDtoAuthorityEnum._(String name) : super(name);

  static BuiltSet<ConsentScopeGrantViewDtoAuthorityEnum> get values =>
      _$consentScopeGrantViewDtoAuthorityEnumValues;
  static ConsentScopeGrantViewDtoAuthorityEnum valueOf(String name) =>
      _$consentScopeGrantViewDtoAuthorityEnumValueOf(name);
}

class ConsentScopeGrantViewDtoAgeBasisEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ADULT')
  static const ConsentScopeGrantViewDtoAgeBasisEnum ADULT =
      _$consentScopeGrantViewDtoAgeBasisEnum_ADULT;
  @BuiltValueEnumConst(wireName: r'MINOR')
  static const ConsentScopeGrantViewDtoAgeBasisEnum MINOR =
      _$consentScopeGrantViewDtoAgeBasisEnum_MINOR;
  @BuiltValueEnumConst(wireName: r'UNKNOWN')
  static const ConsentScopeGrantViewDtoAgeBasisEnum UNKNOWN =
      _$consentScopeGrantViewDtoAgeBasisEnum_UNKNOWN;

  static Serializer<ConsentScopeGrantViewDtoAgeBasisEnum> get serializer =>
      _$consentScopeGrantViewDtoAgeBasisEnumSerializer;

  const ConsentScopeGrantViewDtoAgeBasisEnum._(String name) : super(name);

  static BuiltSet<ConsentScopeGrantViewDtoAgeBasisEnum> get values =>
      _$consentScopeGrantViewDtoAgeBasisEnumValues;
  static ConsentScopeGrantViewDtoAgeBasisEnum valueOf(String name) =>
      _$consentScopeGrantViewDtoAgeBasisEnumValueOf(name);
}
