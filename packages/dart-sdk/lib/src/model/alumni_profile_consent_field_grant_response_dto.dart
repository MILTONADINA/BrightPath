//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_profile_consent_field_grant_response_dto.g.dart';

/// AlumniProfileConsentFieldGrantResponseDto
///
/// Properties:
/// * [state]
/// * [version] - Latest version (0 when none exists)
/// * [audience]
/// * [windowEnd]
/// * [field]
/// * [purpose]
@BuiltValue()
abstract class AlumniProfileConsentFieldGrantResponseDto
    implements
        Built<
          AlumniProfileConsentFieldGrantResponseDto,
          AlumniProfileConsentFieldGrantResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'state')
  AlumniProfileConsentFieldGrantResponseDtoStateEnum get state;
  // enum stateEnum {  NONE,  GRANTED,  WITHDRAWN,  EXPIRED,  };

  /// Latest version (0 when none exists)
  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'audience')
  AlumniProfileConsentFieldGrantResponseDtoAudienceEnum? get audience;
  // enum audienceEnum {  SAME_SCHOOL_ALUMNI,  STAFF,  };

  @BuiltValueField(wireName: r'window_end')
  DateTime? get windowEnd;

  @BuiltValueField(wireName: r'field')
  AlumniProfileConsentFieldGrantResponseDtoFieldEnum get field;
  // enum fieldEnum {  OCCUPATION,  EMPLOYER,  INDUSTRY,  CITY,  COUNTRY,  CONTACT,  EXTERNAL_LINK,  BIOGRAPHY,  ACHIEVEMENTS,  };

  @BuiltValueField(wireName: r'purpose')
  AlumniProfileConsentFieldGrantResponseDtoPurposeEnum get purpose;
  // enum purposeEnum {  DIRECTORY,  MENTORSHIP,  RECRUITMENT,  RESEARCH,  FUNDRAISING,  };

  AlumniProfileConsentFieldGrantResponseDto._();

  factory AlumniProfileConsentFieldGrantResponseDto([
    void updates(AlumniProfileConsentFieldGrantResponseDtoBuilder b),
  ]) = _$AlumniProfileConsentFieldGrantResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniProfileConsentFieldGrantResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniProfileConsentFieldGrantResponseDto> get serializer =>
      _$AlumniProfileConsentFieldGrantResponseDtoSerializer();
}

class _$AlumniProfileConsentFieldGrantResponseDtoSerializer
    implements PrimitiveSerializer<AlumniProfileConsentFieldGrantResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniProfileConsentFieldGrantResponseDto,
    _$AlumniProfileConsentFieldGrantResponseDto,
  ];

  @override
  final String wireName = r'AlumniProfileConsentFieldGrantResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniProfileConsentFieldGrantResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        AlumniProfileConsentFieldGrantResponseDtoStateEnum,
      ),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'audience';
    yield object.audience == null
        ? null
        : serializers.serialize(
            object.audience,
            specifiedType: const FullType.nullable(
              AlumniProfileConsentFieldGrantResponseDtoAudienceEnum,
            ),
          );
    yield r'window_end';
    yield object.windowEnd == null
        ? null
        : serializers.serialize(
            object.windowEnd,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'field';
    yield serializers.serialize(
      object.field,
      specifiedType: const FullType(
        AlumniProfileConsentFieldGrantResponseDtoFieldEnum,
      ),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(
        AlumniProfileConsentFieldGrantResponseDtoPurposeEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniProfileConsentFieldGrantResponseDto object, {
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
    required AlumniProfileConsentFieldGrantResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniProfileConsentFieldGrantResponseDtoStateEnum,
                    ),
                  )
                  as AlumniProfileConsentFieldGrantResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AlumniProfileConsentFieldGrantResponseDtoAudienceEnum,
                    ),
                  )
                  as AlumniProfileConsentFieldGrantResponseDtoAudienceEnum?;
          if (valueDes == null) continue;
          result.audience = valueDes;
          break;
        case r'window_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.windowEnd = valueDes;
          break;
        case r'field':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniProfileConsentFieldGrantResponseDtoFieldEnum,
                    ),
                  )
                  as AlumniProfileConsentFieldGrantResponseDtoFieldEnum;
          result.field = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniProfileConsentFieldGrantResponseDtoPurposeEnum,
                    ),
                  )
                  as AlumniProfileConsentFieldGrantResponseDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniProfileConsentFieldGrantResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniProfileConsentFieldGrantResponseDtoBuilder();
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

class AlumniProfileConsentFieldGrantResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NONE')
  static const AlumniProfileConsentFieldGrantResponseDtoStateEnum NONE =
      _$alumniProfileConsentFieldGrantResponseDtoStateEnum_NONE;
  @BuiltValueEnumConst(wireName: r'GRANTED')
  static const AlumniProfileConsentFieldGrantResponseDtoStateEnum GRANTED =
      _$alumniProfileConsentFieldGrantResponseDtoStateEnum_GRANTED;
  @BuiltValueEnumConst(wireName: r'WITHDRAWN')
  static const AlumniProfileConsentFieldGrantResponseDtoStateEnum WITHDRAWN =
      _$alumniProfileConsentFieldGrantResponseDtoStateEnum_WITHDRAWN;
  @BuiltValueEnumConst(wireName: r'EXPIRED')
  static const AlumniProfileConsentFieldGrantResponseDtoStateEnum EXPIRED =
      _$alumniProfileConsentFieldGrantResponseDtoStateEnum_EXPIRED;

  static Serializer<AlumniProfileConsentFieldGrantResponseDtoStateEnum>
  get serializer =>
      _$alumniProfileConsentFieldGrantResponseDtoStateEnumSerializer;

  const AlumniProfileConsentFieldGrantResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<AlumniProfileConsentFieldGrantResponseDtoStateEnum>
  get values => _$alumniProfileConsentFieldGrantResponseDtoStateEnumValues;
  static AlumniProfileConsentFieldGrantResponseDtoStateEnum valueOf(
    String name,
  ) => _$alumniProfileConsentFieldGrantResponseDtoStateEnumValueOf(name);
}

class AlumniProfileConsentFieldGrantResponseDtoAudienceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SAME_SCHOOL_ALUMNI')
  static const AlumniProfileConsentFieldGrantResponseDtoAudienceEnum
  SAME_SCHOOL_ALUMNI =
      _$alumniProfileConsentFieldGrantResponseDtoAudienceEnum_SAME_SCHOOL_ALUMNI;
  @BuiltValueEnumConst(wireName: r'STAFF')
  static const AlumniProfileConsentFieldGrantResponseDtoAudienceEnum STAFF =
      _$alumniProfileConsentFieldGrantResponseDtoAudienceEnum_STAFF;

  static Serializer<AlumniProfileConsentFieldGrantResponseDtoAudienceEnum>
  get serializer =>
      _$alumniProfileConsentFieldGrantResponseDtoAudienceEnumSerializer;

  const AlumniProfileConsentFieldGrantResponseDtoAudienceEnum._(String name)
    : super(name);

  static BuiltSet<AlumniProfileConsentFieldGrantResponseDtoAudienceEnum>
  get values => _$alumniProfileConsentFieldGrantResponseDtoAudienceEnumValues;
  static AlumniProfileConsentFieldGrantResponseDtoAudienceEnum valueOf(
    String name,
  ) => _$alumniProfileConsentFieldGrantResponseDtoAudienceEnumValueOf(name);
}

class AlumniProfileConsentFieldGrantResponseDtoFieldEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'OCCUPATION')
  static const AlumniProfileConsentFieldGrantResponseDtoFieldEnum OCCUPATION =
      _$alumniProfileConsentFieldGrantResponseDtoFieldEnum_OCCUPATION;
  @BuiltValueEnumConst(wireName: r'EMPLOYER')
  static const AlumniProfileConsentFieldGrantResponseDtoFieldEnum EMPLOYER =
      _$alumniProfileConsentFieldGrantResponseDtoFieldEnum_EMPLOYER;
  @BuiltValueEnumConst(wireName: r'INDUSTRY')
  static const AlumniProfileConsentFieldGrantResponseDtoFieldEnum INDUSTRY =
      _$alumniProfileConsentFieldGrantResponseDtoFieldEnum_INDUSTRY;
  @BuiltValueEnumConst(wireName: r'CITY')
  static const AlumniProfileConsentFieldGrantResponseDtoFieldEnum CITY =
      _$alumniProfileConsentFieldGrantResponseDtoFieldEnum_CITY;
  @BuiltValueEnumConst(wireName: r'COUNTRY')
  static const AlumniProfileConsentFieldGrantResponseDtoFieldEnum COUNTRY =
      _$alumniProfileConsentFieldGrantResponseDtoFieldEnum_COUNTRY;
  @BuiltValueEnumConst(wireName: r'CONTACT')
  static const AlumniProfileConsentFieldGrantResponseDtoFieldEnum CONTACT =
      _$alumniProfileConsentFieldGrantResponseDtoFieldEnum_CONTACT;
  @BuiltValueEnumConst(wireName: r'EXTERNAL_LINK')
  static const AlumniProfileConsentFieldGrantResponseDtoFieldEnum
  EXTERNAL_LINK =
      _$alumniProfileConsentFieldGrantResponseDtoFieldEnum_EXTERNAL_LINK;
  @BuiltValueEnumConst(wireName: r'BIOGRAPHY')
  static const AlumniProfileConsentFieldGrantResponseDtoFieldEnum BIOGRAPHY =
      _$alumniProfileConsentFieldGrantResponseDtoFieldEnum_BIOGRAPHY;
  @BuiltValueEnumConst(wireName: r'ACHIEVEMENTS')
  static const AlumniProfileConsentFieldGrantResponseDtoFieldEnum ACHIEVEMENTS =
      _$alumniProfileConsentFieldGrantResponseDtoFieldEnum_ACHIEVEMENTS;

  static Serializer<AlumniProfileConsentFieldGrantResponseDtoFieldEnum>
  get serializer =>
      _$alumniProfileConsentFieldGrantResponseDtoFieldEnumSerializer;

  const AlumniProfileConsentFieldGrantResponseDtoFieldEnum._(String name)
    : super(name);

  static BuiltSet<AlumniProfileConsentFieldGrantResponseDtoFieldEnum>
  get values => _$alumniProfileConsentFieldGrantResponseDtoFieldEnumValues;
  static AlumniProfileConsentFieldGrantResponseDtoFieldEnum valueOf(
    String name,
  ) => _$alumniProfileConsentFieldGrantResponseDtoFieldEnumValueOf(name);
}

class AlumniProfileConsentFieldGrantResponseDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DIRECTORY')
  static const AlumniProfileConsentFieldGrantResponseDtoPurposeEnum DIRECTORY =
      _$alumniProfileConsentFieldGrantResponseDtoPurposeEnum_DIRECTORY;
  @BuiltValueEnumConst(wireName: r'MENTORSHIP')
  static const AlumniProfileConsentFieldGrantResponseDtoPurposeEnum MENTORSHIP =
      _$alumniProfileConsentFieldGrantResponseDtoPurposeEnum_MENTORSHIP;
  @BuiltValueEnumConst(wireName: r'RECRUITMENT')
  static const AlumniProfileConsentFieldGrantResponseDtoPurposeEnum
  RECRUITMENT =
      _$alumniProfileConsentFieldGrantResponseDtoPurposeEnum_RECRUITMENT;
  @BuiltValueEnumConst(wireName: r'RESEARCH')
  static const AlumniProfileConsentFieldGrantResponseDtoPurposeEnum RESEARCH =
      _$alumniProfileConsentFieldGrantResponseDtoPurposeEnum_RESEARCH;
  @BuiltValueEnumConst(wireName: r'FUNDRAISING')
  static const AlumniProfileConsentFieldGrantResponseDtoPurposeEnum
  FUNDRAISING =
      _$alumniProfileConsentFieldGrantResponseDtoPurposeEnum_FUNDRAISING;

  static Serializer<AlumniProfileConsentFieldGrantResponseDtoPurposeEnum>
  get serializer =>
      _$alumniProfileConsentFieldGrantResponseDtoPurposeEnumSerializer;

  const AlumniProfileConsentFieldGrantResponseDtoPurposeEnum._(String name)
    : super(name);

  static BuiltSet<AlumniProfileConsentFieldGrantResponseDtoPurposeEnum>
  get values => _$alumniProfileConsentFieldGrantResponseDtoPurposeEnumValues;
  static AlumniProfileConsentFieldGrantResponseDtoPurposeEnum valueOf(
    String name,
  ) => _$alumniProfileConsentFieldGrantResponseDtoPurposeEnumValueOf(name);
}
