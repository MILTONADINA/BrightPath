//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_profile_consent_grant_dto.g.dart';

/// AlumniProfileConsentGrantDto
///
/// Properties:
/// * [intentId] - Client intent identifier for replay
/// * [expectedVersion] - Version the client last read (0 when none exists)
/// * [audience]
/// * [windowStart]
/// * [windowEnd]
@BuiltValue()
abstract class AlumniProfileConsentGrantDto
    implements
        Built<
          AlumniProfileConsentGrantDto,
          AlumniProfileConsentGrantDtoBuilder
        > {
  /// Client intent identifier for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Version the client last read (0 when none exists)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'audience')
  AlumniProfileConsentGrantDtoAudienceEnum get audience;
  // enum audienceEnum {  SAME_SCHOOL_ALUMNI,  STAFF,  };

  @BuiltValueField(wireName: r'window_start')
  DateTime get windowStart;

  @BuiltValueField(wireName: r'window_end')
  DateTime get windowEnd;

  AlumniProfileConsentGrantDto._();

  factory AlumniProfileConsentGrantDto([
    void updates(AlumniProfileConsentGrantDtoBuilder b),
  ]) = _$AlumniProfileConsentGrantDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniProfileConsentGrantDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniProfileConsentGrantDto> get serializer =>
      _$AlumniProfileConsentGrantDtoSerializer();
}

class _$AlumniProfileConsentGrantDtoSerializer
    implements PrimitiveSerializer<AlumniProfileConsentGrantDto> {
  @override
  final Iterable<Type> types = const [
    AlumniProfileConsentGrantDto,
    _$AlumniProfileConsentGrantDto,
  ];

  @override
  final String wireName = r'AlumniProfileConsentGrantDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniProfileConsentGrantDto object, {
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
      specifiedType: const FullType(AlumniProfileConsentGrantDtoAudienceEnum),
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
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniProfileConsentGrantDto object, {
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
    required AlumniProfileConsentGrantDtoBuilder result,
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
                      AlumniProfileConsentGrantDtoAudienceEnum,
                    ),
                  )
                  as AlumniProfileConsentGrantDtoAudienceEnum;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniProfileConsentGrantDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniProfileConsentGrantDtoBuilder();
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

class AlumniProfileConsentGrantDtoAudienceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SAME_SCHOOL_ALUMNI')
  static const AlumniProfileConsentGrantDtoAudienceEnum SAME_SCHOOL_ALUMNI =
      _$alumniProfileConsentGrantDtoAudienceEnum_SAME_SCHOOL_ALUMNI;
  @BuiltValueEnumConst(wireName: r'STAFF')
  static const AlumniProfileConsentGrantDtoAudienceEnum STAFF =
      _$alumniProfileConsentGrantDtoAudienceEnum_STAFF;

  static Serializer<AlumniProfileConsentGrantDtoAudienceEnum> get serializer =>
      _$alumniProfileConsentGrantDtoAudienceEnumSerializer;

  const AlumniProfileConsentGrantDtoAudienceEnum._(String name) : super(name);

  static BuiltSet<AlumniProfileConsentGrantDtoAudienceEnum> get values =>
      _$alumniProfileConsentGrantDtoAudienceEnumValues;
  static AlumniProfileConsentGrantDtoAudienceEnum valueOf(String name) =>
      _$alumniProfileConsentGrantDtoAudienceEnumValueOf(name);
}
