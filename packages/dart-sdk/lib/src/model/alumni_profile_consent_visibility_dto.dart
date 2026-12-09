//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_profile_consent_visibility_dto.g.dart';

/// AlumniProfileConsentVisibilityDto
///
/// Properties:
/// * [intentId] - Client intent identifier for replay
/// * [expectedVersion] - Version the client last read (0 when none exists)
/// * [audience]
/// * [windowStart]
/// * [windowEnd]
/// * [purpose]
@BuiltValue()
abstract class AlumniProfileConsentVisibilityDto
    implements
        Built<
          AlumniProfileConsentVisibilityDto,
          AlumniProfileConsentVisibilityDtoBuilder
        > {
  /// Client intent identifier for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Version the client last read (0 when none exists)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'audience')
  AlumniProfileConsentVisibilityDtoAudienceEnum get audience;
  // enum audienceEnum {  SAME_SCHOOL_ALUMNI,  STAFF,  };

  @BuiltValueField(wireName: r'window_start')
  DateTime get windowStart;

  @BuiltValueField(wireName: r'window_end')
  DateTime get windowEnd;

  @BuiltValueField(wireName: r'purpose')
  AlumniProfileConsentVisibilityDtoPurposeEnum get purpose;
  // enum purposeEnum {  DIRECTORY,  MENTORSHIP,  RECRUITMENT,  RESEARCH,  FUNDRAISING,  };

  AlumniProfileConsentVisibilityDto._();

  factory AlumniProfileConsentVisibilityDto([
    void updates(AlumniProfileConsentVisibilityDtoBuilder b),
  ]) = _$AlumniProfileConsentVisibilityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniProfileConsentVisibilityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniProfileConsentVisibilityDto> get serializer =>
      _$AlumniProfileConsentVisibilityDtoSerializer();
}

class _$AlumniProfileConsentVisibilityDtoSerializer
    implements PrimitiveSerializer<AlumniProfileConsentVisibilityDto> {
  @override
  final Iterable<Type> types = const [
    AlumniProfileConsentVisibilityDto,
    _$AlumniProfileConsentVisibilityDto,
  ];

  @override
  final String wireName = r'AlumniProfileConsentVisibilityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniProfileConsentVisibilityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(
        AlumniProfileConsentVisibilityDtoAudienceEnum,
      ),
    );
    yield r'window_start';
    yield serializers.serialize(
      object.windowStart,
      specifiedType: const FullType(DateTime),
    );
    yield r'window_end';
    yield serializers.serialize(
      object.windowEnd,
      specifiedType: const FullType(DateTime),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(
        AlumniProfileConsentVisibilityDtoPurposeEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniProfileConsentVisibilityDto object, {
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
    required AlumniProfileConsentVisibilityDtoBuilder result,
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
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniProfileConsentVisibilityDtoAudienceEnum,
                    ),
                  )
                  as AlumniProfileConsentVisibilityDtoAudienceEnum;
          result.audience = valueDes;
          break;
        case r'window_start':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.windowStart = valueDes;
          break;
        case r'window_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.windowEnd = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniProfileConsentVisibilityDtoPurposeEnum,
                    ),
                  )
                  as AlumniProfileConsentVisibilityDtoPurposeEnum;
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
  AlumniProfileConsentVisibilityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniProfileConsentVisibilityDtoBuilder();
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

class AlumniProfileConsentVisibilityDtoAudienceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SAME_SCHOOL_ALUMNI')
  static const AlumniProfileConsentVisibilityDtoAudienceEnum
  SAME_SCHOOL_ALUMNI =
      _$alumniProfileConsentVisibilityDtoAudienceEnum_SAME_SCHOOL_ALUMNI;
  @BuiltValueEnumConst(wireName: r'STAFF')
  static const AlumniProfileConsentVisibilityDtoAudienceEnum STAFF =
      _$alumniProfileConsentVisibilityDtoAudienceEnum_STAFF;

  static Serializer<AlumniProfileConsentVisibilityDtoAudienceEnum>
  get serializer => _$alumniProfileConsentVisibilityDtoAudienceEnumSerializer;

  const AlumniProfileConsentVisibilityDtoAudienceEnum._(String name)
    : super(name);

  static BuiltSet<AlumniProfileConsentVisibilityDtoAudienceEnum> get values =>
      _$alumniProfileConsentVisibilityDtoAudienceEnumValues;
  static AlumniProfileConsentVisibilityDtoAudienceEnum valueOf(String name) =>
      _$alumniProfileConsentVisibilityDtoAudienceEnumValueOf(name);
}

class AlumniProfileConsentVisibilityDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DIRECTORY')
  static const AlumniProfileConsentVisibilityDtoPurposeEnum DIRECTORY =
      _$alumniProfileConsentVisibilityDtoPurposeEnum_DIRECTORY;
  @BuiltValueEnumConst(wireName: r'MENTORSHIP')
  static const AlumniProfileConsentVisibilityDtoPurposeEnum MENTORSHIP =
      _$alumniProfileConsentVisibilityDtoPurposeEnum_MENTORSHIP;
  @BuiltValueEnumConst(wireName: r'RECRUITMENT')
  static const AlumniProfileConsentVisibilityDtoPurposeEnum RECRUITMENT =
      _$alumniProfileConsentVisibilityDtoPurposeEnum_RECRUITMENT;
  @BuiltValueEnumConst(wireName: r'RESEARCH')
  static const AlumniProfileConsentVisibilityDtoPurposeEnum RESEARCH =
      _$alumniProfileConsentVisibilityDtoPurposeEnum_RESEARCH;
  @BuiltValueEnumConst(wireName: r'FUNDRAISING')
  static const AlumniProfileConsentVisibilityDtoPurposeEnum FUNDRAISING =
      _$alumniProfileConsentVisibilityDtoPurposeEnum_FUNDRAISING;

  static Serializer<AlumniProfileConsentVisibilityDtoPurposeEnum>
  get serializer => _$alumniProfileConsentVisibilityDtoPurposeEnumSerializer;

  const AlumniProfileConsentVisibilityDtoPurposeEnum._(String name)
    : super(name);

  static BuiltSet<AlumniProfileConsentVisibilityDtoPurposeEnum> get values =>
      _$alumniProfileConsentVisibilityDtoPurposeEnumValues;
  static AlumniProfileConsentVisibilityDtoPurposeEnum valueOf(String name) =>
      _$alumniProfileConsentVisibilityDtoPurposeEnumValueOf(name);
}
