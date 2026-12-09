//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_profile_consent_purpose_grant_response_dto.g.dart';

/// AlumniProfileConsentPurposeGrantResponseDto
///
/// Properties:
/// * [state]
/// * [version] - Latest version (0 when none exists)
/// * [audience]
/// * [windowEnd]
/// * [purpose]
@BuiltValue()
abstract class AlumniProfileConsentPurposeGrantResponseDto
    implements
        Built<
          AlumniProfileConsentPurposeGrantResponseDto,
          AlumniProfileConsentPurposeGrantResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'state')
  AlumniProfileConsentPurposeGrantResponseDtoStateEnum get state;
  // enum stateEnum {  NONE,  GRANTED,  WITHDRAWN,  EXPIRED,  };

  /// Latest version (0 when none exists)
  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'audience')
  AlumniProfileConsentPurposeGrantResponseDtoAudienceEnum? get audience;
  // enum audienceEnum {  SAME_SCHOOL_ALUMNI,  STAFF,  };

  @BuiltValueField(wireName: r'window_end')
  DateTime? get windowEnd;

  @BuiltValueField(wireName: r'purpose')
  AlumniProfileConsentPurposeGrantResponseDtoPurposeEnum get purpose;
  // enum purposeEnum {  DIRECTORY,  MENTORSHIP,  RECRUITMENT,  RESEARCH,  FUNDRAISING,  };

  AlumniProfileConsentPurposeGrantResponseDto._();

  factory AlumniProfileConsentPurposeGrantResponseDto([
    void updates(AlumniProfileConsentPurposeGrantResponseDtoBuilder b),
  ]) = _$AlumniProfileConsentPurposeGrantResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniProfileConsentPurposeGrantResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniProfileConsentPurposeGrantResponseDto>
  get serializer => _$AlumniProfileConsentPurposeGrantResponseDtoSerializer();
}

class _$AlumniProfileConsentPurposeGrantResponseDtoSerializer
    implements
        PrimitiveSerializer<AlumniProfileConsentPurposeGrantResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniProfileConsentPurposeGrantResponseDto,
    _$AlumniProfileConsentPurposeGrantResponseDto,
  ];

  @override
  final String wireName = r'AlumniProfileConsentPurposeGrantResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniProfileConsentPurposeGrantResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        AlumniProfileConsentPurposeGrantResponseDtoStateEnum,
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
              AlumniProfileConsentPurposeGrantResponseDtoAudienceEnum,
            ),
          );
    yield r'window_end';
    yield object.windowEnd == null
        ? null
        : serializers.serialize(
            object.windowEnd,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(
        AlumniProfileConsentPurposeGrantResponseDtoPurposeEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniProfileConsentPurposeGrantResponseDto object, {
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
    required AlumniProfileConsentPurposeGrantResponseDtoBuilder result,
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
                      AlumniProfileConsentPurposeGrantResponseDtoStateEnum,
                    ),
                  )
                  as AlumniProfileConsentPurposeGrantResponseDtoStateEnum;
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
                      AlumniProfileConsentPurposeGrantResponseDtoAudienceEnum,
                    ),
                  )
                  as AlumniProfileConsentPurposeGrantResponseDtoAudienceEnum?;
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
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniProfileConsentPurposeGrantResponseDtoPurposeEnum,
                    ),
                  )
                  as AlumniProfileConsentPurposeGrantResponseDtoPurposeEnum;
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
  AlumniProfileConsentPurposeGrantResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniProfileConsentPurposeGrantResponseDtoBuilder();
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

class AlumniProfileConsentPurposeGrantResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NONE')
  static const AlumniProfileConsentPurposeGrantResponseDtoStateEnum NONE =
      _$alumniProfileConsentPurposeGrantResponseDtoStateEnum_NONE;
  @BuiltValueEnumConst(wireName: r'GRANTED')
  static const AlumniProfileConsentPurposeGrantResponseDtoStateEnum GRANTED =
      _$alumniProfileConsentPurposeGrantResponseDtoStateEnum_GRANTED;
  @BuiltValueEnumConst(wireName: r'WITHDRAWN')
  static const AlumniProfileConsentPurposeGrantResponseDtoStateEnum WITHDRAWN =
      _$alumniProfileConsentPurposeGrantResponseDtoStateEnum_WITHDRAWN;
  @BuiltValueEnumConst(wireName: r'EXPIRED')
  static const AlumniProfileConsentPurposeGrantResponseDtoStateEnum EXPIRED =
      _$alumniProfileConsentPurposeGrantResponseDtoStateEnum_EXPIRED;

  static Serializer<AlumniProfileConsentPurposeGrantResponseDtoStateEnum>
  get serializer =>
      _$alumniProfileConsentPurposeGrantResponseDtoStateEnumSerializer;

  const AlumniProfileConsentPurposeGrantResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<AlumniProfileConsentPurposeGrantResponseDtoStateEnum>
  get values => _$alumniProfileConsentPurposeGrantResponseDtoStateEnumValues;
  static AlumniProfileConsentPurposeGrantResponseDtoStateEnum valueOf(
    String name,
  ) => _$alumniProfileConsentPurposeGrantResponseDtoStateEnumValueOf(name);
}

class AlumniProfileConsentPurposeGrantResponseDtoAudienceEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SAME_SCHOOL_ALUMNI')
  static const AlumniProfileConsentPurposeGrantResponseDtoAudienceEnum
  SAME_SCHOOL_ALUMNI =
      _$alumniProfileConsentPurposeGrantResponseDtoAudienceEnum_SAME_SCHOOL_ALUMNI;
  @BuiltValueEnumConst(wireName: r'STAFF')
  static const AlumniProfileConsentPurposeGrantResponseDtoAudienceEnum STAFF =
      _$alumniProfileConsentPurposeGrantResponseDtoAudienceEnum_STAFF;

  static Serializer<AlumniProfileConsentPurposeGrantResponseDtoAudienceEnum>
  get serializer =>
      _$alumniProfileConsentPurposeGrantResponseDtoAudienceEnumSerializer;

  const AlumniProfileConsentPurposeGrantResponseDtoAudienceEnum._(String name)
    : super(name);

  static BuiltSet<AlumniProfileConsentPurposeGrantResponseDtoAudienceEnum>
  get values => _$alumniProfileConsentPurposeGrantResponseDtoAudienceEnumValues;
  static AlumniProfileConsentPurposeGrantResponseDtoAudienceEnum valueOf(
    String name,
  ) => _$alumniProfileConsentPurposeGrantResponseDtoAudienceEnumValueOf(name);
}

class AlumniProfileConsentPurposeGrantResponseDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DIRECTORY')
  static const AlumniProfileConsentPurposeGrantResponseDtoPurposeEnum
  DIRECTORY =
      _$alumniProfileConsentPurposeGrantResponseDtoPurposeEnum_DIRECTORY;
  @BuiltValueEnumConst(wireName: r'MENTORSHIP')
  static const AlumniProfileConsentPurposeGrantResponseDtoPurposeEnum
  MENTORSHIP =
      _$alumniProfileConsentPurposeGrantResponseDtoPurposeEnum_MENTORSHIP;
  @BuiltValueEnumConst(wireName: r'RECRUITMENT')
  static const AlumniProfileConsentPurposeGrantResponseDtoPurposeEnum
  RECRUITMENT =
      _$alumniProfileConsentPurposeGrantResponseDtoPurposeEnum_RECRUITMENT;
  @BuiltValueEnumConst(wireName: r'RESEARCH')
  static const AlumniProfileConsentPurposeGrantResponseDtoPurposeEnum RESEARCH =
      _$alumniProfileConsentPurposeGrantResponseDtoPurposeEnum_RESEARCH;
  @BuiltValueEnumConst(wireName: r'FUNDRAISING')
  static const AlumniProfileConsentPurposeGrantResponseDtoPurposeEnum
  FUNDRAISING =
      _$alumniProfileConsentPurposeGrantResponseDtoPurposeEnum_FUNDRAISING;

  static Serializer<AlumniProfileConsentPurposeGrantResponseDtoPurposeEnum>
  get serializer =>
      _$alumniProfileConsentPurposeGrantResponseDtoPurposeEnumSerializer;

  const AlumniProfileConsentPurposeGrantResponseDtoPurposeEnum._(String name)
    : super(name);

  static BuiltSet<AlumniProfileConsentPurposeGrantResponseDtoPurposeEnum>
  get values => _$alumniProfileConsentPurposeGrantResponseDtoPurposeEnumValues;
  static AlumniProfileConsentPurposeGrantResponseDtoPurposeEnum valueOf(
    String name,
  ) => _$alumniProfileConsentPurposeGrantResponseDtoPurposeEnumValueOf(name);
}
