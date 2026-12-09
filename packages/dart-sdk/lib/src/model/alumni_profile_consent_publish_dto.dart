//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_profile_consent_publish_dto.g.dart';

/// AlumniProfileConsentPublishDto
///
/// Properties:
/// * [intentId] - Client intent identifier for replay
/// * [expectedVersion] - Version the client last read (0 when none exists)
/// * [audience]
/// * [windowStart]
/// * [windowEnd]
/// * [expectedGrantVersion] - Version of the DIRECTORY grant the client last read
@BuiltValue()
abstract class AlumniProfileConsentPublishDto
    implements
        Built<
          AlumniProfileConsentPublishDto,
          AlumniProfileConsentPublishDtoBuilder
        > {
  /// Client intent identifier for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Version the client last read (0 when none exists)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'audience')
  AlumniProfileConsentPublishDtoAudienceEnum get audience;
  // enum audienceEnum {  SAME_SCHOOL_ALUMNI,  STAFF,  };

  @BuiltValueField(wireName: r'window_start')
  DateTime get windowStart;

  @BuiltValueField(wireName: r'window_end')
  DateTime get windowEnd;

  /// Version of the DIRECTORY grant the client last read
  @BuiltValueField(wireName: r'expected_grant_version')
  num? get expectedGrantVersion;

  AlumniProfileConsentPublishDto._();

  factory AlumniProfileConsentPublishDto([
    void updates(AlumniProfileConsentPublishDtoBuilder b),
  ]) = _$AlumniProfileConsentPublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniProfileConsentPublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniProfileConsentPublishDto> get serializer =>
      _$AlumniProfileConsentPublishDtoSerializer();
}

class _$AlumniProfileConsentPublishDtoSerializer
    implements PrimitiveSerializer<AlumniProfileConsentPublishDto> {
  @override
  final Iterable<Type> types = const [
    AlumniProfileConsentPublishDto,
    _$AlumniProfileConsentPublishDto,
  ];

  @override
  final String wireName = r'AlumniProfileConsentPublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniProfileConsentPublishDto object, {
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
      specifiedType: const FullType(AlumniProfileConsentPublishDtoAudienceEnum),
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
    if (object.expectedGrantVersion != null) {
      yield r'expected_grant_version';
      yield serializers.serialize(
        object.expectedGrantVersion,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniProfileConsentPublishDto object, {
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
    required AlumniProfileConsentPublishDtoBuilder result,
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
                      AlumniProfileConsentPublishDtoAudienceEnum,
                    ),
                  )
                  as AlumniProfileConsentPublishDtoAudienceEnum;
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
        case r'expected_grant_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedGrantVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniProfileConsentPublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniProfileConsentPublishDtoBuilder();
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

class AlumniProfileConsentPublishDtoAudienceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SAME_SCHOOL_ALUMNI')
  static const AlumniProfileConsentPublishDtoAudienceEnum SAME_SCHOOL_ALUMNI =
      _$alumniProfileConsentPublishDtoAudienceEnum_SAME_SCHOOL_ALUMNI;
  @BuiltValueEnumConst(wireName: r'STAFF')
  static const AlumniProfileConsentPublishDtoAudienceEnum STAFF =
      _$alumniProfileConsentPublishDtoAudienceEnum_STAFF;

  static Serializer<AlumniProfileConsentPublishDtoAudienceEnum>
  get serializer => _$alumniProfileConsentPublishDtoAudienceEnumSerializer;

  const AlumniProfileConsentPublishDtoAudienceEnum._(String name) : super(name);

  static BuiltSet<AlumniProfileConsentPublishDtoAudienceEnum> get values =>
      _$alumniProfileConsentPublishDtoAudienceEnumValues;
  static AlumniProfileConsentPublishDtoAudienceEnum valueOf(String name) =>
      _$alumniProfileConsentPublishDtoAudienceEnumValueOf(name);
}
