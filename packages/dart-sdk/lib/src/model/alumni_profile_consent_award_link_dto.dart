//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_profile_consent_award_link_dto.g.dart';

/// AlumniProfileConsentAwardLinkDto
///
/// Properties:
/// * [intentId] - Client intent identifier for replay
/// * [awardRef] - Immutable award reference
/// * [awardVersion] - Exact immutable award version
/// * [programmeEnrolmentRef]
@BuiltValue()
abstract class AlumniProfileConsentAwardLinkDto
    implements
        Built<
          AlumniProfileConsentAwardLinkDto,
          AlumniProfileConsentAwardLinkDtoBuilder
        > {
  /// Client intent identifier for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Immutable award reference
  @BuiltValueField(wireName: r'award_ref')
  String get awardRef;

  /// Exact immutable award version
  @BuiltValueField(wireName: r'award_version')
  num get awardVersion;

  @BuiltValueField(wireName: r'programme_enrolment_ref')
  String? get programmeEnrolmentRef;

  AlumniProfileConsentAwardLinkDto._();

  factory AlumniProfileConsentAwardLinkDto([
    void updates(AlumniProfileConsentAwardLinkDtoBuilder b),
  ]) = _$AlumniProfileConsentAwardLinkDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniProfileConsentAwardLinkDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniProfileConsentAwardLinkDto> get serializer =>
      _$AlumniProfileConsentAwardLinkDtoSerializer();
}

class _$AlumniProfileConsentAwardLinkDtoSerializer
    implements PrimitiveSerializer<AlumniProfileConsentAwardLinkDto> {
  @override
  final Iterable<Type> types = const [
    AlumniProfileConsentAwardLinkDto,
    _$AlumniProfileConsentAwardLinkDto,
  ];

  @override
  final String wireName = r'AlumniProfileConsentAwardLinkDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniProfileConsentAwardLinkDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'award_ref';
    yield serializers.serialize(
      object.awardRef,
      specifiedType: const FullType(String),
    );
    yield r'award_version';
    yield serializers.serialize(
      object.awardVersion,
      specifiedType: const FullType(num),
    );
    if (object.programmeEnrolmentRef != null) {
      yield r'programme_enrolment_ref';
      yield serializers.serialize(
        object.programmeEnrolmentRef,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniProfileConsentAwardLinkDto object, {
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
    required AlumniProfileConsentAwardLinkDtoBuilder result,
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
        case r'award_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.awardRef = valueDes;
          break;
        case r'award_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.awardVersion = valueDes;
          break;
        case r'programme_enrolment_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.programmeEnrolmentRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniProfileConsentAwardLinkDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniProfileConsentAwardLinkDtoBuilder();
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
